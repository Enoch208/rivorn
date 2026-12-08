import { LocalnetTransactionError } from "@ellipsis-labs/rise/litesvm";
import { type CompiledInstruction, type Snapshot, planForSnapshot, positionsOf } from "@rivorn/phoenix-adapter";
import type { MarketCondition, OrderExecution } from "@rivorn/receipts";
import { type Plan, type Policy, type Scenario, planFingerprint, validateReductions } from "@rivorn/risk-core";
import type { FixtureExchange } from "./exchange";
import { averagePriceTicks, decodeExecution } from "./fills";

export interface ExecutionRequest {
  readonly snapshot: Snapshot;
  readonly scenarios: readonly Scenario[];
  readonly policy: Policy;
  readonly plan: Plan;
  readonly marketCondition: MarketCondition;
  readonly nowMs: number;
}

export const executionGate = (request: ExecutionRequest, pre: Snapshot): string[] => {
  const reasons: string[] = [];
  if (request.snapshot.snapshotHash !== request.plan.snapshotHash) reasons.push("CLIENT_SNAPSHOT_DOES_NOT_MATCH_PLAN");
  if (pre.snapshotHash !== request.plan.snapshotHash) reasons.push("PRE_STATE_HASH_MISMATCH");
  if (request.plan.status !== "FEASIBLE" || request.plan.actions.length === 0) reasons.push("PLAN_HAS_NO_EXECUTABLE_ACTIONS");
  if (request.nowMs > request.plan.expiresAtMs) reasons.push("PLAN_EXPIRED");
  for (const issue of validateReductions(request.plan.actions, positionsOf(pre)).flatMap((check) => check.issues.map((code) => `${check.symbol}_${code}`))) {
    reasons.push(`INVALID_ACTION_${issue}`);
  }
  if (reasons.length === 0) {
    const replanned = planForSnapshot({ snapshot: pre, scenarios: request.scenarios, policy: request.policy, createdAtMs: request.plan.createdAtMs });
    if (planFingerprint(replanned) !== planFingerprint(request.plan)) reasons.push("PLAN_DOES_NOT_MATCH_INPUTS");
  }
  return reasons;
};

export const sendOrder = async (exchange: FixtureExchange, entry: CompiledInstruction, request: ExecutionRequest): Promise<OrderExecution> => {
  const action = request.plan.actions[entry.compiled.index];
  if (!action) {
    throw new Error(`compiled order ${entry.compiled.index} has no plan action`);
  }
  const before = (await exchange.ctx.position(exchange.trader, action.symbol)).baseLots;
  const base = { order: entry.compiled, expectedFillPriceTicks: action.expectedFillPriceTicks, expectedFeeAtoms: action.feeAtoms, positionBeforeLots: before.toString() };
  try {
    const decoded = decodeExecution(await exchange.ctx.trySend([entry.instruction], exchange.trader));
    const after = (await exchange.ctx.position(exchange.trader, action.symbol)).baseLots;
    const average = averagePriceTicks(decoded.fills);
    return {
      ...base,
      outcome: "FILLED",
      errorName: null,
      errorMessage: null,
      signature: decoded.signature,
      computeUnits: decoded.computeUnits.toString(),
      fills: decoded.fills.map((fill) => ({ baseLots: fill.baseLots.toString(), priceTicks: fill.priceTicks.toString(), quoteAtoms: fill.quoteAtoms.toString() })),
      filledLots: decoded.filledLots.toString(),
      averagePriceTicks: average === null ? null : average.toString(),
      takerFeeAtoms: decoded.takerFeeAtoms.toString(),
      positionAfterLots: after.toString(),
    };
  } catch (error) {
    if (!(error instanceof LocalnetTransactionError)) {
      throw error;
    }
    const after = (await exchange.ctx.position(exchange.trader, action.symbol)).baseLots;
    return {
      ...base,
      outcome: "REJECTED_BY_PROGRAM",
      errorName: error.errorName(),
      errorMessage: error.parsed?.failure?.message ?? error.message,
      signature: null,
      computeUnits: null,
      fills: [],
      filledLots: "0",
      averagePriceTicks: null,
      takerFeeAtoms: "0",
      positionAfterLots: after.toString(),
    };
  }
};

export const unsentOrder = async (
  exchange: FixtureExchange,
  entry: CompiledInstruction,
  request: ExecutionRequest,
  outcome: "BLOCKED_BY_INSPECTION" | "NOT_SENT",
): Promise<OrderExecution> => {
  const action = request.plan.actions[entry.compiled.index];
  const lots = (await exchange.ctx.position(exchange.trader, entry.compiled.symbol)).baseLots.toString();
  return {
    order: entry.compiled,
    outcome,
    errorName: null,
    errorMessage: null,
    signature: null,
    computeUnits: null,
    fills: [],
    filledLots: "0",
    averagePriceTicks: null,
    takerFeeAtoms: "0",
    expectedFillPriceTicks: action?.expectedFillPriceTicks ?? "0",
    expectedFeeAtoms: action?.feeAtoms ?? "0",
    positionBeforeLots: lots,
    positionAfterLots: lots,
  };
};


