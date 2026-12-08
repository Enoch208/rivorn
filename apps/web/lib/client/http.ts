import type { z } from "zod";
import type { Snapshot } from "@rivorn/phoenix-adapter";
import type { Reduction } from "@rivorn/risk-core";
import { ApiErrorSchema } from "@/lib/contracts";
import { matchesApprovedOrders } from "./simulation";

export async function request<T>(url: string, schema: z.ZodType<T>, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const raw = await response.text();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`HTTP ${response.status} · The endpoint returned an unreadable response.`);
  }
  if (!response.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    if (parsed.success) throw new Error(`${parsed.data.error.code} · ${parsed.data.error.message}`);
    throw new Error(`HTTP ${response.status} · The error response did not match the API contract.`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`INVALID_RESPONSE · ${issue.path.join(".") || "response"} · ${issue.message}`);
  }
  return result.data;
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : "The request failed.";

export async function simulateOrders(account: Snapshot["account"], reductions: readonly Reduction[], signal: AbortSignal) {
  const { SimulationRequestSchema, SimulationResponseSchema } = await import("../simulation-contract");
  const body = SimulationRequestSchema.parse({ authority: account.authority, reductions });
  const evidence = await request("/api/accounts/simulate", SimulationResponseSchema, body, signal);
  if (!matchesApprovedOrders(evidence, account, reductions)) throw new Error("INVALID_RESPONSE · Simulation differs from the approved account or orders.");
  return evidence;
}
