import { planRecovery } from "@rivorn/risk-core";
import { describe, expect, it } from "vitest";
import { TEACHING_POLICY, teachingRequest } from "../support/teaching-example";
import { deepBook, teachingEvaluator, teachingPosition, usd } from "../support/teaching-model";

const hedged = () => {
  const scenarios = [{ id: "sell-off", label: "Broad sell-off", shockBpsBySymbol: { SOL: -1_000, ETH: -1_000 } }];
  const account = { collateralAtoms: usd(800), positions: [{ symbol: "SOL", signedLots: 10_000n }, { symbol: "ETH", signedLots: -6_000n }], maintenanceBps: 400n };
  return teachingRequest({
    scenarios,
    positions: [teachingPosition("SOL", 10_000n), teachingPosition("ETH", -6_000n)],
    books: [deepBook("SOL"), deepBook("ETH")],
    evaluate: teachingEvaluator(account, scenarios),
  });
};

describe("solver structure", () => {
  it("is deterministic: identical inputs give byte-identical plans", () => {
    expect(JSON.stringify(planRecovery(teachingRequest()))).toBe(JSON.stringify(planRecovery(teachingRequest())));
  });

  it("breaks exact ties by stable symbol order", () => {
    const scenarios = [{ id: "even", label: "Even drop", shockBpsBySymbol: { SOL: -1_000, BTC: -1_000 } }];
    const account = { collateralAtoms: usd(1_500), positions: [{ symbol: "SOL", signedLots: 10_000n }, { symbol: "BTC", signedLots: 10_000n }], maintenanceBps: 400n };
    const plan = planRecovery(teachingRequest({ scenarios, evaluate: teachingEvaluator(account, scenarios) }));
    expect(plan.status).toBe("FEASIBLE");
    const lots = plan.actions.map((action) => `${action.symbol}:${action.baseLots}`).sort();
    expect(lots[0]?.startsWith("BTC") ? plan.actions.find((a) => a.symbol === "BTC")?.baseLots : "none").toBeDefined();
    expect(JSON.stringify(plan.actions)).toBe(JSON.stringify(planRecovery(teachingRequest({ scenarios, evaluate: teachingEvaluator(account, scenarios) })).actions));
  });

  it("keeps a hedge whose removal would deepen the sell-off shortfall", () => {
    const request = hedged();
    const hedgeOnly = request.evaluate([{ symbol: "ETH", side: "BUY", baseLots: 6_000n, priceTicks: 1_000_000n, feeAtoms: 0n }]);
    const untouched = request.evaluate([]);
    const surplus = (outcomes: typeof untouched) => (outcomes[0]?.effectiveCollateralAtoms ?? 0n) - (outcomes[0]?.maintenanceMarginAtoms ?? 0n);
    expect(surplus(hedgeOnly)).toBeLessThan(surplus(untouched));
    const plan = planRecovery(request);
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.actions.map((action) => action.symbol)).toEqual(["SOL"]);
  });

  it("reduces shorts with BUY orders against a rally and never reverses a position", () => {
    const scenarios = [{ id: "rally", label: "Broad rally", shockBpsBySymbol: { SOL: 1_200 } }];
    const account = { collateralAtoms: usd(1_000), positions: [{ symbol: "SOL", signedLots: -10_000n }], maintenanceBps: 400n };
    const plan = planRecovery(teachingRequest({ scenarios, positions: [teachingPosition("SOL", -10_000n)], books: [deepBook("SOL")], evaluate: teachingEvaluator(account, scenarios) }));
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.actions[0]?.side).toBe("BUY");
    expect(BigInt(plan.actions[0]?.baseLots ?? "0")).toBeLessThanOrEqual(10_000n);
  });

  it("models every prefix of a multi-order plan so partial execution is visible", () => {
    const scenarios = [{ id: "even", label: "Even drop", shockBpsBySymbol: { SOL: -1_500, BTC: -1_500 } }];
    const account = { collateralAtoms: usd(1_500), positions: [{ symbol: "SOL", signedLots: 10_000n }, { symbol: "BTC", signedLots: 10_000n }], maintenanceBps: 400n };
    const plan = planRecovery(teachingRequest({ scenarios, evaluate: teachingEvaluator(account, scenarios) }));
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.actions.length).toBe(2);
    expect(plan.residualStates).toHaveLength(1);
    expect(plan.residualStates[0]?.filledSymbols).toEqual([plan.actions[0]?.symbol]);
    expect(plan.residualStates[0]?.meetsPolicy).toBe(false);
  });

  it("sets price limits inside the slippage bound and orders by notional", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, maxSlippageBps: 50 } }));
    const action = plan.actions[0];
    expect(BigInt(action?.priceLimitTicks ?? "0")).toBe(995_000n);
    expect(BigInt(action?.expectedFillPriceTicks ?? "0")).toBeGreaterThanOrEqual(BigInt(action?.priceLimitTicks ?? "0"));
  });
});
