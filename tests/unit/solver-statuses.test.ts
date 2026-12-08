import { planRecovery } from "@rivorn/risk-core";
import { describe, expect, it } from "vitest";
import { TEACHING_POLICY, TEACHING_SCENARIOS, teachingRequest } from "../support/teaching-example";
import { deepBook, teachingEvaluator, teachingPosition, usd } from "../support/teaching-model";

describe("solver statuses", () => {
  it("returns NO_ACTION when the baseline already meets every scenario", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, minStressBufferAtoms: "0" }, scenarios: [{ id: "flat", label: "No move", shockBpsBySymbol: {} }], evaluate: teachingEvaluator({ collateralAtoms: usd(1_500), positions: [{ symbol: "SOL", signedLots: 10_000n }, { symbol: "BTC", signedLots: 10_000n }], maintenanceBps: 400n }, [{ id: "flat", label: "No move", shockBpsBySymbol: {} }]) }));
    expect(plan.status).toBe("NO_ACTION");
    expect(plan.actions).toEqual([]);
    expect(plan.before.every((result) => result.meetsPolicy)).toBe(true);
  });

  it("returns STALE_DATA without evaluating anything", () => {
    let calls = 0;
    const plan = planRecovery(teachingRequest({ dataIssue: "BOOK_OLDER_THAN_15S", evaluate: () => { calls += 1; return []; } }));
    expect(plan.status).toBe("STALE_DATA");
    expect(plan.reasonCodes).toEqual(["BOOK_OLDER_THAN_15S"]);
    expect(calls).toBe(0);
  });

  it("returns UNSUPPORTED with the adapter's reasons and no executable actions", () => {
    const plan = planRecovery(teachingRequest({ unsupportedReasons: ["SPOT_COLLATERAL_PRESENT"] }));
    expect(plan.status).toBe("UNSUPPORTED");
    expect(plan.reasonCodes).toEqual(["SPOT_COLLATERAL_PRESENT"]);
    expect(plan.actions).toEqual([]);
  });

  it("names the gross-reduction cap when it excludes every passing candidate", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, maxGrossReductionBps: 2_000 } }));
    expect(plan.status).toBe("NO_FEASIBLE_PLAN_FOUND");
    expect(plan.reasonCodes).toContain("GROSS_REDUCTION_CAP_EXCLUDED_CANDIDATES");
  });

  it("names the execution-cost cap when it excludes every passing candidate", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, maxExecutionCostAtoms: usd(5).toString() } }));
    expect(plan.status).toBe("NO_FEASIBLE_PLAN_FOUND");
    expect(plan.reasonCodes).toContain("EXECUTION_COST_CAP_EXCLUDED_CANDIDATES");
  });

  it("reports thin books instead of planning orders the book cannot fill", () => {
    const plan = planRecovery(teachingRequest({ books: [deepBook("SOL", 3_000n), deepBook("BTC", 3_000n)] }));
    expect(plan.status).toBe("NO_FEASIBLE_PLAN_FOUND");
    expect(plan.reasonCodes).toContain("INSUFFICIENT_BOOK_DEPTH_FOR_SOME_CANDIDATES");
  });

  it("cannot meet a positive buffer with zero collateral, even closing everything", () => {
    const account = { collateralAtoms: 0n, positions: [{ symbol: "SOL", signedLots: 10_000n }, { symbol: "BTC", signedLots: 10_000n }], maintenanceBps: 400n };
    const plan = planRecovery(teachingRequest({ evaluate: teachingEvaluator(account, TEACHING_SCENARIOS) }));
    expect(plan.status).toBe("NO_FEASIBLE_PLAN_FOUND");
    expect(plan.reasonCodes).toContain("CLOSING_EVERY_UNLOCKED_POSITION_STILL_FAILS");
    expect(plan.comparison?.fullClose.feasible).toBe(false);
  });

  it("stops at the deadline and says the grid was not exhausted", () => {
    let tick = 0;
    const plan = planRecovery(teachingRequest({ now: () => (tick += 10_000) }));
    expect(plan.status).toBe("NO_FEASIBLE_PLAN_FOUND");
    expect(plan.search.stoppedBy).toBe("DEADLINE");
    expect(plan.search.exhaustiveWithinGrid).toBe(false);
    expect(plan.reasonCodes).toContain("SEARCH_BUDGET_EXHAUSTED");
  });

  it("reports a full close as infeasible when the gross cap forbids it", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, maxGrossReductionBps: 5_000 } }));
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.comparison?.fullClose).toMatchObject({ feasible: false, reason: "FULL_CLOSE_GROSS_CAP" });
  });

  it("does not plan a short reduction against positions it has no book for", () => {
    expect(() =>
      planRecovery(teachingRequest({ positions: [teachingPosition("SOL", 10_000n), teachingPosition("ETH", -1_000n)], books: [deepBook("SOL")] })),
    ).toThrow(/missing order book for ETH/);
  });
});
