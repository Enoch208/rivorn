"use client";

import { useEffect, useRef, useState } from "react";
import type { MarketCondition } from "@rivorn/receipts";
import { liveStageNames, stageNames, type StageName } from "@/components/workstation/AppFrame";
import { API_ROUTES, ExecuteRequestSchema, ExecuteResponseSchema, PlanRequestSchema, PlanResponseSchema,
  type ExecuteResponse, type WorkspaceResponse } from "@/lib/contracts";
import type { SimulationResponse } from "../simulation-contract";
import { approvalBlock, type Planned } from "./approval";
import { initialDraft, validateDraft, type Draft } from "./draft";
import { request, errorMessage, simulateOrders } from "./http";

export type { Planned } from "./approval";

export function useWorkspace(workspace: WorkspaceResponse) {
  const live = workspace.mode === "LIVE_READ_ONLY";
  const stages: readonly StageName[] = live ? liveStageNames : stageNames;
  const [navigation, setNavigation] = useState<{ readonly stage: StageName; readonly furthest: number }>({ stage: "Portfolio", furthest: 0 });
  const { stage, furthest } = navigation;
  function show(next: StageName, newPlan = false) {
    const index = stages.indexOf(next);
    setNavigation(previous => ({ stage: next, furthest: newPlan ? index : Math.max(previous.furthest, index) }));
  }
  const [draft, setDraft] = useState(() => initialDraft(workspace));
  const [prepared, setPrepared] = useState<Planned>();
  const [stale, setStale] = useState(false);
  const [result, setResult] = useState<ExecuteResponse>();
  const [liveApproval, setLiveApproval] = useState<{ planId: string; evidence?: SimulationResponse }>();
  const [pending, setPending] = useState<"plan" | "execute" | "simulate">();
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const valid = validateDraft(draft);
  useEffect(() => () => active.current?.abort(), []);

  function edit(next: Draft) {
    if (active.current) return;
    setDraft(next);
    setStale(Boolean(prepared));
    setResult(undefined);
    setLiveApproval(undefined);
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
    setLiveApproval(undefined);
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

  async function approve(confirmed: boolean, marketCondition: MarketCondition) {
    if (!prepared || !confirmed || stale || result || active.current || stage !== "Review") return;
    const { plan } = prepared.response;
    const reason = approvalBlock(workspace, prepared) ?? (Date.now() >= plan.expiresAtMs ? "Plan expired; recompute" : undefined);
    if (reason) { setError(reason); return; }
    if (live) {
      if (!liveApproval) setLiveApproval({ planId: plan.id });
      setError("");
      show("Simulate");
      return;
    }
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

  async function simulate() {
    if (!live || !prepared || !liveApproval || liveApproval.evidence || stale || active.current || stage !== "Simulate") return;
    const { plan } = prepared.response;
    if (liveApproval.planId !== plan.id || Date.now() >= plan.expiresAtMs) {
      setError("Approval expired. Read the live account again and review a fresh plan.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setPending("simulate");
    setError("");
    try {
      const evidence = await simulateOrders(prepared.inputs.snapshot.account, plan.actions, controller.signal);
      if (!controller.signal.aborted) setLiveApproval({ planId: plan.id, evidence });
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
    Simulate: liveApproval ? undefined : "Approve the reviewed order set to simulate.",
    Execute: result ? undefined : !workspace.executable ? workspace.executionNote : "Approve the reviewed order set to execute.",
    Receipt: result ? undefined : !workspace.executable ? workspace.executionNote : "A returned execution receipt is required.",
  };
  function navigate(next: StageName) {
    if (active.current || !stages.includes(next) || blocked[next] || next === stage) return;
    setError("");
    show(next);
  }
  return { stage, stages, furthest, draft, prepared, stale, result, liveApproval, pending, error, valid, edit, lock, generate, approve, simulate, blocked, navigate };
}

export type WorkspaceFlow = ReturnType<typeof useWorkspace>;
