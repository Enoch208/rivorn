"use client";

import { useEffect, useRef, useState } from "react";
import type { MarketCondition } from "@rivorn/receipts";
import { stageNames, type StageName } from "@/components/workstation/AppFrame";
import { API_ROUTES, ExecuteRequestSchema, ExecuteResponseSchema, PlanRequestSchema, PlanResponseSchema,
  type ExecuteResponse, type PlanRequestBody, type PlanResponse, type WorkspaceResponse } from "@/lib/contracts";
import { initialDraft, validateDraft, type Draft } from "./draft";
import { request, errorMessage } from "./http";

export interface Planned {
  readonly inputs: PlanRequestBody;
  readonly response: PlanResponse;
}

export function approvalBlock(workspace: WorkspaceResponse, prepared: Planned) {
  if (!workspace.executable || workspace.mode !== "RECOVERY_LAB") return workspace.executionNote || "Execution is unavailable in this workspace.";
  const { plan, orders, ordersNote } = prepared.response;
  if (plan.status !== "FEASIBLE" || !plan.actions.length) return "A feasible plan with reduce-only actions is required.";
  if (!orders.length) return ordersNote || "No compiled orders available.";
  if (orders.length !== plan.actions.length || orders.some((order, index) =>
    order.index !== index || order.symbol !== plan.actions[index].symbol || order.side !== plan.actions[index].side)) return "Compiled orders do not match the plan actions.";
  if (orders.some(order => !order.inspectionPassed || !order.inspection.length || order.inspection.some(check => !check.passed))) {
    return "Every compiled order must pass inspection.";
  }
}

export function useWorkspace(workspace: WorkspaceResponse) {
  const [navigation, setNavigation] = useState<{ readonly stage: StageName; readonly furthest: number }>({ stage: "Portfolio", furthest: 0 });
  const { stage, furthest } = navigation;
  function show(next: StageName, newPlan = false) {
    const index = stageNames.indexOf(next);
    setNavigation(previous => ({ stage: next, furthest: newPlan ? index : Math.max(previous.furthest, index) }));
  }
  const [draft, setDraft] = useState(() => initialDraft(workspace));
  const [prepared, setPrepared] = useState<Planned>();
  const [stale, setStale] = useState(false);
  const [result, setResult] = useState<ExecuteResponse>();
  const [pending, setPending] = useState<"plan" | "execute">();
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const valid = validateDraft(draft);
  useEffect(() => () => active.current?.abort(), []);

  function edit(next: Draft) {
    if (active.current) return;
    setDraft(next);
    setStale(Boolean(prepared));
    setResult(undefined);
    setError("");
  }
  function lock(symbol: string, locked: boolean) {
    edit({ ...draft, locks: locked ? [...new Set([...draft.locks, symbol])] : draft.locks.filter(item => item !== symbol) });
  }

  async function generate() {
    if (!valid.inputs || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending("plan");
    setStale(Boolean(prepared));
    setResult(undefined);
    setError("");
    if (prepared) show("Plan", true);
    try {
      const inputs = PlanRequestSchema.parse({ snapshot: workspace.snapshot, ...valid.inputs });
      const response = await request(API_ROUTES.plans, PlanResponseSchema, inputs, controller.signal);
      if (controller.signal.aborted) return;
      setPrepared({ inputs, response });
      setStale(false);
      show("Plan", true);
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }

  async function execute(confirmed: boolean, marketCondition: MarketCondition) {
    if (!prepared || !confirmed || stale || result || active.current || stage !== "Review") return;
    const { plan } = prepared.response;
    const reason = approvalBlock(workspace, prepared) ?? (Date.now() >= plan.expiresAtMs ? "Plan expired; recompute" : undefined);
    if (reason) { setError(reason); return; }
    const controller = new AbortController();
    active.current = controller;
    setPending("execute");
    show("Execute");
    setError("");
    try {
      const body = ExecuteRequestSchema.parse({ ...prepared.inputs, plan, approval: { planId: plan.id, acknowledged: true }, marketCondition });
      const response = await request(API_ROUTES.executions, ExecuteResponseSchema, body, controller.signal);
      if (!controller.signal.aborted) setResult(response);
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(undefined);
    }
  }

  const reviewReason = !prepared ? "Generate a recovery plan first." : stale ? "Recompute the superseded plan."
    : prepared.response.plan.status !== "FEASIBLE" || !prepared.response.plan.actions.length ? "Review requires a feasible plan with actions." : undefined;
  const blocked: Partial<Record<StageName, string>> = {
    Plan: prepared ? undefined : "Generate a recovery plan first.",
    Review: reviewReason,
    Execute: result ? undefined : !workspace.executable ? workspace.executionNote : "Approve the reviewed order set to execute.",
    Receipt: result ? undefined : !workspace.executable ? workspace.executionNote : "A returned execution receipt is required.",
  };
  function navigate(next: StageName) {
    if (active.current || blocked[next] || next === stage) return;
    setError("");
    show(next);
  }
  return { stage, furthest, draft, prepared, stale, result, pending, error, valid, edit, lock, generate, execute, blocked, navigate };
}

export type WorkspaceFlow = ReturnType<typeof useWorkspace>;
