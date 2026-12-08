import { planRecovery, solve } from "@rivorn/risk-core";
import { describe, expect, it } from "vitest";
import { TEACHING_POLICY, teachingRequest } from "../support/teaching-example";
import { usd } from "../support/teaching-model";

const surplusOf = (results: readonly { scenarioId: string; maintenanceSurplusAtoms: string }[], id: string) =>
  BigInt(results.find((result) => result.scenarioId === id)?.maintenanceSurplusAtoms ?? "NaN");

describe("teaching fixture (simplified 4% maintenance model, not Phoenix margin)", () => {
  it("reproduces the no-action shortfall in both scenarios", () => {
    const plan = planRecovery(teachingRequest());
    expect(surplusOf(plan.before, "scenario-a")).toBe(-usd(452));
    expect(surplusOf(plan.before, "scenario-b")).toBe(-usd(68));
  });

  it("finds the $4,500 SOL-only plan that meets both scenarios", () => {
    const plan = planRecovery(teachingRequest());
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.actions).toHaveLength(1);
    expect(plan.actions[0]).toMatchObject({ symbol: "SOL", side: "SELL", baseLots: "4500", reduceOnly: true, minimumFillLots: "4500" });
    expect(BigInt(plan.grossExposureReducedAtoms)).toBe(usd(4_500));
    expect(BigInt(plan.grossExposureRetainedAtoms)).toBe(usd(15_500));
    expect(surplusOf(plan.projectedAfter, "scenario-a")).toBe(usd(151));
    expect(surplusOf(plan.projectedAfter, "scenario-b")).toBe(usd(189.4));
  });

  it("finds the $6,400 pro-rata baseline under identical assumptions", () => {
    const comparison = planRecovery(teachingRequest()).comparison;
    expect(comparison?.proRata.feasible).toBe(true);
    expect(comparison?.proRata.trimBps).toBe(3_200);
    expect(BigInt(comparison?.proRata.grossReducedAtoms ?? "0")).toBe(usd(6_400));
    expect(surplusOf(comparison?.proRata.results ?? [], "scenario-a")).toBe(usd(159.84));
    expect(surplusOf(comparison?.proRata.results ?? [], "scenario-b")).toBe(usd(420.96));
  });

  it("measures $1,900 more exposure kept, 29.68% less notional sold than pro-rata", () => {
    const comparison = planRecovery(teachingRequest()).comparison;
    expect(comparison?.comparable).toBe(true);
    expect(BigInt(comparison?.exposurePreservedVsProRataAtoms ?? "0")).toBe(usd(1_900));
    expect(comparison?.reductionSavedVsProRataBps).toBe(2_968);
  });

  it("returns an honest infeasible result when SOL is locked, even after closing all BTC", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, lockedSymbols: ["SOL"] } }));
    expect(plan.status).toBe("NO_FEASIBLE_PLAN_FOUND");
    expect(plan.actions).toEqual([]);
    expect(plan.reasonCodes).toContain("NO_FEASIBLE_PLAN_IN_SEARCHED_GRID");
    expect(plan.reasonCodes).toContain("CLOSING_EVERY_UNLOCKED_POSITION_STILL_FAILS");
    expect(plan.comparison?.comparable).toBe(false);
    expect(plan.comparison?.proRata.feasible).toBe(false);
    expect(plan.closestCandidate?.lotsBySymbol).toEqual({ BTC: "10000", SOL: "0" });
  });

  it("keeps the same plan when BTC is locked because the winner never touched BTC", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, lockedSymbols: ["BTC"] } }));
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.actions.map((action) => [action.symbol, action.baseLots])).toEqual([["SOL", "4500"]]);
  });

  it("records search metadata that proves the result is exact within the grid", () => {
    const outcome = solve(teachingRequest());
    expect(outcome.status).toBe("FEASIBLE");
    if (outcome.status !== "FEASIBLE") return;
    expect(outcome.search.candidatesInGrid).toBe(440);
    expect(outcome.search.exhaustiveWithinGrid).toBe(true);
    expect(outcome.search.stoppedBy).toBe("FIRST_FEASIBLE_IN_OBJECTIVE_ORDER");
    expect(outcome.search.refinementCandidatesEvaluated).toBeGreaterThan(0);
  });
});
