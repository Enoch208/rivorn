import { type Market, assembleCandidate, lotsAtBps } from "./candidates";
import type { SearchContext } from "./search";
import { type EvaluatedCandidate, evaluateCandidate, searchOrdered } from "./search";

export type BaselineOutcome =
  | { readonly feasible: true; readonly evaluated: EvaluatedCandidate; readonly trimBps: number | null; readonly candidatesEvaluated: number }
  | { readonly feasible: false; readonly reason: string; readonly closest: EvaluatedCandidate | null; readonly candidatesEvaluated: number };

const unlocked = (markets: readonly Market[]): boolean => markets.some((market) => !market.locked);

export const PRO_RATA_STEP_BPS = 100;

export const proRataBaseline = (context: SearchContext): BaselineOutcome => {
  if (!unlocked(context.markets)) {
    return { feasible: false, reason: "ALL_POSITIONS_LOCKED", closest: null, candidatesEvaluated: 0 };
  }
  const vectors: bigint[][] = [];
  for (let bps = PRO_RATA_STEP_BPS; bps <= 10_000; bps += PRO_RATA_STEP_BPS) {
    vectors.push(context.markets.map((market) => (market.locked ? 0n : lotsAtBps(market.absLots, bps))));
  }
  const result = searchOrdered(context, vectors);
  if (!result.winner) {
    return { feasible: false, reason: "NO_FEASIBLE_PRO_RATA_TRIM_IN_1_PERCENT_STEPS", closest: result.closest, candidatesEvaluated: result.evaluated };
  }
  const winner = result.winner;
  const index = vectors.findIndex((vector) => vector.join(",") === winner.candidate.lots.join(","));
  return { feasible: true, evaluated: winner, trimBps: (index + 1) * PRO_RATA_STEP_BPS, candidatesEvaluated: result.evaluated };
};

export const fullCloseBaseline = (context: SearchContext): BaselineOutcome => {
  if (!unlocked(context.markets)) {
    return { feasible: false, reason: "ALL_POSITIONS_LOCKED", closest: null, candidatesEvaluated: 0 };
  }
  const lots = context.markets.map((market) => (market.locked ? 0n : market.absLots));
  const assembled = assembleCandidate(context.markets, lots, context.fills, context.policy, context.grossCapAtoms);
  if ("rejection" in assembled) {
    return { feasible: false, reason: `FULL_CLOSE_${assembled.rejection}`, closest: null, candidatesEvaluated: 0 };
  }
  const evaluated = evaluateCandidate(context, assembled.candidate);
  if (!evaluated.feasible) {
    return { feasible: false, reason: "FULL_CLOSE_FAILS_SELECTED_SCENARIOS", closest: evaluated, candidatesEvaluated: 1 };
  }
  return { feasible: true, evaluated, trimBps: 10_000, candidatesEvaluated: 1 };
};
