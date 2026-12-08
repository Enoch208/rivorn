import { type Market, grossNotionalAtoms } from "./candidates";
import type { BaselineOutcome } from "./baselines";
import type { Comparison, Strategy, StrategySummary } from "./plan-schema";
import type { EvaluatedCandidate } from "./search";

export const summarize = (
  strategy: Strategy,
  markets: readonly Market[],
  evaluated: EvaluatedCandidate | null,
  details: { feasible: boolean; reason: string | null; trimBps: number | null; candidatesEvaluated: number; granularity: string },
): StrategySummary => {
  const gross = grossNotionalAtoms(markets);
  const reduced = evaluated?.candidate.grossReducedAtoms ?? 0n;
  return {
    strategy,
    feasible: details.feasible,
    reason: details.reason,
    trimBps: details.trimBps,
    lotsBySymbol: Object.fromEntries(markets.map((market, index) => [market.position.symbol, (evaluated?.candidate.lots[index] ?? 0n).toString()])),
    grossReducedAtoms: reduced.toString(),
    grossRetainedAtoms: (gross - reduced).toString(),
    costAtoms: (evaluated?.candidate.costAtoms ?? 0n).toString(),
    worstSurplusAtoms: evaluated ? evaluated.worstSurplusAtoms.toString() : null,
    results: evaluated ? [...evaluated.results] : [],
    candidatesEvaluated: details.candidatesEvaluated,
    granularity: details.granularity,
  };
};

export const summarizeBaseline = (strategy: Strategy, markets: readonly Market[], outcome: BaselineOutcome, granularity: string): StrategySummary =>
  outcome.feasible
    ? summarize(strategy, markets, outcome.evaluated, { feasible: true, reason: null, trimBps: outcome.trimBps, candidatesEvaluated: outcome.candidatesEvaluated, granularity })
    : summarize(strategy, markets, outcome.closest, { feasible: false, reason: outcome.reason, trimBps: null, candidatesEvaluated: outcome.candidatesEvaluated, granularity });

export const compare = (rivorn: StrategySummary | null, proRata: StrategySummary, fullClose: StrategySummary): Comparison => {
  if (!rivorn || !rivorn.feasible) {
    return { rivorn, proRata, fullClose, exposurePreservedVsProRataAtoms: null, reductionSavedVsProRataBps: null, comparable: false, note: "No feasible Rivorn plan in the searched grid, so there is nothing to compare." };
  }
  if (!proRata.feasible) {
    return { rivorn, proRata, fullClose, exposurePreservedVsProRataAtoms: null, reductionSavedVsProRataBps: null, comparable: false, note: "Pro-rata found no feasible trim under the same constraints; no percentage improvement is claimed." };
  }
  const saved = BigInt(proRata.grossReducedAtoms) - BigInt(rivorn.grossReducedAtoms);
  const base = BigInt(proRata.grossReducedAtoms);
  const bps = base === 0n ? 0 : Number((saved * 10_000n) / base);
  return {
    rivorn,
    proRata,
    fullClose,
    exposurePreservedVsProRataAtoms: saved.toString(),
    reductionSavedVsProRataBps: bps,
    comparable: true,
    note: saved === 0n ? "Measured improvement over pro-rata is zero for this portfolio and policy." : "Both plans use the same snapshot, scenarios, fees, book and policy.",
  };
};
