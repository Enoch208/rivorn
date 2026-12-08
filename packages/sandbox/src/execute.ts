import { type Capture, compileReductions } from "@rivorn/phoenix-adapter";
import { type ExecutionResult, ExecutionResultSchema, type ExecutionStatus, type OrderExecution } from "@rivorn/receipts";
import { allMeet } from "@rivorn/risk-core";
import { pullLiquidityInsideLimit } from "./adverse";
import { buildFixtureExchange } from "./exchange";
import { type ExecutionRequest, executionGate, sendOrder, unsentOrder } from "./execution-steps";
import type { RecoveryLab } from "./portfolio";
import type { VerifiedPrograms } from "./programs";
import { observeScenarios, observedFees, observedGrossReduced } from "./reconcile";
import { VM_SOURCE_LABEL, snapshotFromVm, venueOf } from "./vm-snapshot";

export interface ExecutionEnvironment {
  readonly capture: Capture;
  readonly lab: RecoveryLab;
  readonly programs: VerifiedPrograms;
}

const statusOf = (orders: readonly OrderExecution[]): ExecutionStatus => {
  const filled = orders.filter((order) => order.outcome === "FILLED").length;
  if (filled === 0) return "NOT_EXECUTED";
  return filled === orders.length ? "COMPLETED" : "PARTIAL";
};

const reasonsOf = (orders: readonly OrderExecution[], status: ExecutionStatus): string[] => {
  if (status === "COMPLETED") return ["ALL_ORDERS_FILLED"];
  const rejected = orders.find((order) => order.outcome === "REJECTED_BY_PROGRAM");
  const blocked = orders.some((order) => order.outcome === "BLOCKED_BY_INSPECTION");
  return [
    ...(blocked ? ["BLOCKED_BY_INSPECTION"] : []),
    ...(rejected ? [`ORDER_${rejected.order.index + 1}_${rejected.order.symbol}_REJECTED_${rejected.errorName ?? "UNKNOWN"}`] : []),
    ...(orders.some((order) => order.outcome === "NOT_SENT") ? ["REMAINING_ORDERS_NOT_SENT"] : []),
  ];
};

export const executePlan = async (request: ExecutionRequest, environment: ExecutionEnvironment): Promise<ExecutionResult> => {
  const started = performance.now();
  const exchange = await buildFixtureExchange(environment.capture, environment.lab, environment.programs);
  const pre = await snapshotFromVm(exchange);
  const rebuildMs = performance.now() - started;
  const gateReasons = executionGate(request, pre);
  const metadata = await exchange.ctx.metadata();
  const trader = { authority: pre.account.authority, traderAccount: pre.account.traderAccount };
  const compiled = compileReductions(venueOf(exchange, metadata), trader, request.plan.actions);
  const inspectionPassed = compiled.every((entry) => entry.compiled.inspectionPassed);
  const sendStarted = performance.now();
  let marketConditionNote: string | null = null;
  const orders: OrderExecution[] = [];
  if (gateReasons.length > 0 || !inspectionPassed) {
    for (const entry of compiled) {
      orders.push(await unsentOrder(exchange, entry, request, gateReasons.length > 0 ? "NOT_SENT" : "BLOCKED_BY_INSPECTION"));
    }
  } else {
    const target = request.plan.actions[request.plan.actions.length - 1];
    if (request.marketCondition === "TOP_OF_BOOK_PULLED" && target) {
      marketConditionNote = await pullLiquidityInsideLimit(exchange, target);
    }
    for (const entry of compiled) {
      const stopped = orders.some((order) => order.outcome !== "FILLED");
      orders.push(stopped ? await unsentOrder(exchange, entry, request, "NOT_SENT") : await sendOrder(exchange, entry, request));
    }
  }
  const executeMs = performance.now() - sendStarted;
  const reconcileStarted = performance.now();
  const post = await snapshotFromVm(exchange);
  const observedAfter = observeScenarios(post, request.scenarios, request.policy);
  const status = statusOf(orders);
  return ExecutionResultSchema.parse({
    schemaVersion: 1,
    planId: request.plan.id,
    snapshotHash: request.plan.snapshotHash,
    environment: "LOCAL_PHOENIX_VM",
    sourceLabel: VM_SOURCE_LABEL,
    marketCondition: request.marketCondition,
    marketConditionNote,
    preStateHash: pre.snapshotHash,
    preStateMatches: pre.snapshotHash === request.plan.snapshotHash,
    status,
    reasonCodes: gateReasons.length > 0 ? gateReasons : reasonsOf(orders, status),
    orders,
    postStateHash: post.snapshotHash,
    observedAfter,
    observedMeetsPolicy: allMeet(observedAfter),
    observedGrossReducedAtoms: observedGrossReduced(pre, orders).toString(),
    observedFeeAtoms: observedFees(orders).toString(),
    timings: { rebuildMs, executeMs, reconcileMs: performance.now() - reconcileStarted },
  });
};
