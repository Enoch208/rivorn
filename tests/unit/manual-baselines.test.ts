import { PlanSchema, planRecovery } from "@rivorn/risk-core";
import { describe, expect, it, vi } from "vitest";
import { TEACHING_POLICY, teachingRequest } from "../support/teaching-example";
import { deepBook, teachingEvaluator, teachingPosition, usd } from "../support/teaching-model";

describe("manual baselines on the teaching account", () => {
  it("uses the original zero-fill evaluation, including each signed surplus and margin tier", () => {
    const request = teachingRequest();
    const evaluate = vi.fn(request.evaluate);
    const plan = PlanSchema.parse(planRecovery({ ...request, evaluate }));
    const unchanged = plan.comparison?.doNothing;
    expect(unchanged).toMatchObject({
      feasible: false, grossReducedAtoms: "0", costAtoms: "0", lotsBySymbol: { BTC: "0", SOL: "0" },
      grossRetainedAtoms: plan.grossExposureBeforeAtoms, worstSurplusAtoms: (-usd(452)).toString(), results: plan.before,
    });
    expect(unchanged?.results.map(row => [row.maintenanceSurplusAtoms, row.riskTier, row.meetsPolicy])).toEqual([
      [(-usd(452)).toString(), "liquidatable", false], [(-usd(68)).toString(), "liquidatable", false],
    ]);
    expect(evaluate.mock.calls.filter(([fills]) => fills.length === 0)).toHaveLength(1);
  });

  it("accepts the empty prefix for all four strategies when the current positions meet the buffer", () => {
    const scenarios = [{ id: "flat", label: "No move", shockBpsBySymbol: {} }];
    const plan = planRecovery(teachingRequest({ scenarios, policy: { ...TEACHING_POLICY, lockedSymbols: ["SOL", "BTC"] } }));
    expect(plan.status).toBe("NO_ACTION");
    expect(plan.search.stoppedBy).toBe("NOT_RUN");
    const comparison = plan.comparison;
    for (const row of [comparison?.doNothing, comparison?.closeLargestFirst, comparison?.proRata, comparison?.rivorn]) {
      expect(row).toMatchObject({
        feasible: true, grossReducedAtoms: "0", costAtoms: "0", grossRetainedAtoms: usd(20_000).toString(),
        worstSurplusAtoms: usd(700).toString(), results: plan.before,
      });
    }
    expect(comparison?.closeLargestFirst?.closedSymbols).toEqual([]);
  });

  it("uses the same margin-tier requirement even when the surplus exceeds the buffer", () => {
    const plan = planRecovery(teachingRequest({
      scenarios: [{ id: "flat", label: "No move", shockBpsBySymbol: {} }], rules: { permittedRiskTiers: [] },
    }));
    for (const row of [plan.comparison?.doNothing, plan.comparison?.closeLargestFirst]) {
      expect(row?.feasible).toBe(false);
      expect(BigInt(row?.worstSurplusAtoms ?? "0")).toBeGreaterThan(BigInt(TEACHING_POLICY.minStressBufferAtoms));
    }
  });

  it("ranks absolute mark notional across lot scales and stops at the first passing whole close", () => {
    const scenarios = [{ id: "rally", label: "Short rallies", shockBpsBySymbol: { SOL: 1_200 } }];
    const account = { collateralAtoms: usd(1_500), maintenanceBps: 400n,
      positions: [{ symbol: "BTC", signedLots: 10_000n }, { symbol: "SOL", signedLots: -12_000n }] };
    const evaluate = teachingEvaluator(account, scenarios);
    const plan = planRecovery(teachingRequest({
      positions: [teachingPosition("BTC", 10_000n), { ...teachingPosition("SOL", -6_000n), tickSize: "2" }],
      scenarios, evaluate: fills => evaluate(fills.map(fill =>
        fill.symbol === "SOL" ? { ...fill, baseLots: fill.baseLots * 2n } : fill)),
    }));
    expect(plan.comparison?.closeLargestFirst).toMatchObject({
      feasible: true, reason: null, candidatesEvaluated: 1, closedSymbols: ["SOL"], lotsBySymbol: { BTC: "0", SOL: "6000" },
      grossReducedAtoms: usd(12_000).toString(), costAtoms: usd(24).toString(), worstSurplusAtoms: usd(1_076).toString(),
    });
  });

  it("breaks notional ties by symbol in either input order", () => {
    const request = teachingRequest({ policy: { ...TEACHING_POLICY, minStressBufferAtoms: usd(100).toString() } });
    for (const positions of [request.positions, [...request.positions].reverse()]) {
      expect(planRecovery({ ...request, positions }).comparison?.closeLargestFirst).toMatchObject({
        feasible: true, candidatesEvaluated: 1, closedSymbols: ["BTC"], worstSurplusAtoms: usd(120).toString(),
      });
    }
  });

  it("passes the complete prefix to the margin evaluator in whole-close order", () => {
    const account = { collateralAtoms: usd(1_500), maintenanceBps: 400n,
      positions: [{ symbol: "BTC", signedLots: 10_000n }, { symbol: "SOL", signedLots: 11_000n }] };
    const request = teachingRequest({ policy: { ...TEACHING_POLICY, minStressBufferAtoms: usd(1_400).toString() } });
    const evaluate = vi.fn(teachingEvaluator(account, request.scenarios));
    const positions = account.positions.map(position => teachingPosition(position.symbol, position.signedLots));
    const manual = planRecovery({ ...request, positions, evaluate }).comparison?.closeLargestFirst;
    expect(manual).toMatchObject({ feasible: true, candidatesEvaluated: 2, closedSymbols: ["SOL", "BTC"] });
    expect(evaluate.mock.calls.map(([fills]) => fills.map(fill => [fill.symbol, fill.baseLots]))).toContainEqual([
      ["SOL", 11_000n], ["BTC", 10_000n],
    ]);
  });

  it("leaves a locked position in the stress calculation and reports the final failed prefix", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, lockedSymbols: ["SOL"] } }));
    expect(plan.comparison?.closeLargestFirst).toMatchObject({
      feasible: false, closedSymbols: ["BTC"], lotsBySymbol: { SOL: "0", BTC: "10000" },
      reason: "Closing every unlocked position still misses the policy.", worstSurplusAtoms: usd(120).toString(),
    });
  });

  it.each([
    [{ maxGrossReductionBps: 5_000 }, "gross reduction cap"],
    [{ maxExecutionCostAtoms: usd(30).toString() }, "modeled cost cap"],
  ])("retains the last permitted cut when the next whole close exceeds %o", (cap, reason) => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, ...cap } }));
    expect(plan.comparison?.closeLargestFirst).toMatchObject({
      feasible: false, reason: `The prefix ending at SOL exceeds the ${reason}.`, closedSymbols: ["BTC"],
      lotsBySymbol: { BTC: "10000", SOL: "0" }, grossReducedAtoms: usd(10_000).toString(), costAtoms: usd(20).toString(),
      worstSurplusAtoms: usd(120).toString(),
    });
  });

  it("keeps the empty prefix when the first whole close cannot fill and never skips ahead", () => {
    const plan = planRecovery(teachingRequest({ books: [deepBook("SOL"), deepBook("BTC", 9_999n)] }));
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.comparison?.closeLargestFirst).toMatchObject({
      feasible: false, reason: "The prefix ending at BTC exceeds available book depth.", candidatesEvaluated: 0,
      closedSymbols: [], grossReducedAtoms: "0", costAtoms: "0", results: plan.before,
    });
  });

  it("rejects a whole close outside the slippage bound even with sufficient depth", () => {
    const btc = deepBook("BTC");
    const plan = planRecovery(teachingRequest({
      books: [deepBook("SOL"), { ...btc, bids: btc.bids.map(level => ({ ...level, priceTicks: "989999" })) }],
    }));
    expect(plan.comparison?.closeLargestFirst).toMatchObject({
      feasible: false, reason: "The prefix ending at BTC exceeds the slippage limit.", closedSymbols: [], results: plan.before,
    });
  });

  it("reports all locks without projecting a trade", () => {
    const plan = planRecovery(teachingRequest({ policy: { ...TEACHING_POLICY, lockedSymbols: ["SOL", "BTC"] } }));
    expect(plan.comparison?.closeLargestFirst).toMatchObject({
      feasible: false, reason: "All positions are locked.", closedSymbols: [], grossReducedAtoms: "0", results: plan.before,
    });
  });

  it("omits comparisons when account or data eligibility blocks planning", () => {
    expect(planRecovery(teachingRequest({ unsupportedReasons: ["NO_OPEN_POSITIONS"] })).comparison).toBeNull();
    expect(planRecovery(teachingRequest({ dataIssue: "STALE_BOOK" })).comparison).toBeNull();
  });
});
