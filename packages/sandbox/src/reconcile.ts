import { PHOENIX_RULES, type Snapshot, createPhoenixEvaluator, marketParamsFor } from "@rivorn/phoenix-adapter";
import type { OrderExecution } from "@rivorn/receipts";
import { type Policy, type Scenario, type ScenarioResult, toScenarioResults } from "@rivorn/risk-core";
import { toBig } from "@rivorn/shared";

export const observeScenarios = (snapshot: Snapshot, scenarios: readonly Scenario[], policy: Policy): ScenarioResult[] =>
  toScenarioResults(createPhoenixEvaluator(snapshot, scenarios)([]), policy, PHOENIX_RULES);

export const observedGrossReduced = (pre: Snapshot, orders: readonly OrderExecution[]): bigint =>
  orders.reduce((total, order) => {
    const params = marketParamsFor(pre, order.order.symbol);
    return total + toBig(order.filledLots) * toBig(params.markPriceTicks) * toBig(params.tickSize);
  }, 0n);

export const observedFees = (orders: readonly OrderExecution[]): bigint =>
  orders.reduce((total, order) => total + toBig(order.takerFeeAtoms), 0n);
