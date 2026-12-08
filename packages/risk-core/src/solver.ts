import { applyBpsFloor } from "@rivorn/shared";
import { type Market, FillCache, buildMarkets, grossNotionalAtoms, lotsAtBps } from "./candidates";
import { type EvaluationRules, type Evaluator, allMeet, toScenarioResults } from "./outcome";
import type { Book, Policy, Position, ScenarioResult, SearchMetadata } from "./schemas";
import { type EvaluatedCandidate, type SearchBudget, type SearchContext, type SearchResult, cartesian, searchOrdered } from "./search";
import { compareCandidates } from "./candidates";

export interface SolverLimits {
  readonly gridStepBps: number;
  readonly refineStepBps: number;
  readonly maxCandidates: number;
  readonly deadlineMs: number;
}

export const DEFAULT_LIMITS: SolverLimits = { gridStepBps: 500, refineStepBps: 100, maxCandidates: 20_000, deadlineMs: 5_000 };

export interface SolverRequest {
  readonly positions: readonly Position[];
  readonly books: readonly Book[];
  readonly policy: Policy;
  readonly evaluate: Evaluator;
  readonly rules: EvaluationRules;
  readonly dataIssue: string | null;
  readonly unsupportedReasons: readonly string[];
  readonly limits?: SolverLimits;
  readonly now: () => number;
}

export type SolverOutcome =
  | { readonly status: "STALE_DATA" | "UNSUPPORTED"; readonly reasonCodes: readonly string[] }
  | { readonly status: "NO_ACTION"; readonly markets: readonly Market[]; readonly before: readonly ScenarioResult[]; readonly reasonCodes: readonly string[] }
  | {
      readonly status: "FEASIBLE" | "NO_FEASIBLE_PLAN_FOUND";
      readonly before: readonly ScenarioResult[];
      readonly best: EvaluatedCandidate | null;
      readonly closest: EvaluatedCandidate | null;
      readonly markets: readonly Market[];
      readonly search: SearchMetadata;
      readonly reasonCodes: readonly string[];
    };

export const createContext = (request: SolverRequest, markets: readonly Market[], budget: SearchBudget): SearchContext => ({
  markets,
  policy: request.policy,
  rules: request.rules,
  evaluate: request.evaluate,
  fills: new FillCache(request.policy.maxSlippageBps),
  grossCapAtoms: applyBpsFloor(grossNotionalAtoms(markets), BigInt(request.policy.maxGrossReductionBps)),
  budget,
});

const axis = (market: Market, fromBps: number, toBps: number, stepBps: number): bigint[] => {
  if (market.locked) {
    return [0n];
  }
  const values: bigint[] = [];
  for (let bps = fromBps; bps <= toBps; bps += stepBps) {
    values.push(lotsAtBps(market.absLots, bps));
  }
  return values;
};

const bpsOf = (market: Market, lots: bigint, stepBps: number): number => {
  for (let bps = 0; bps <= 10_000; bps += stepBps) {
    if (lotsAtBps(market.absLots, bps) === lots) {
      return bps;
    }
  }
  return 0;
};

const refine = (context: SearchContext, grid: SearchResult, limits: SolverLimits): { best: EvaluatedCandidate | null; evaluated: number } => {
  const winner = grid.winner;
  if (!winner) {
    return { best: null, evaluated: 0 };
  }
  const axes = context.markets.map((market, index) => {
    const lots = winner.candidate.lots[index] ?? 0n;
    if (lots === 0n) {
      return [0n];
    }
    const top = bpsOf(market, lots, limits.gridStepBps);
    return axis(market, Math.max(0, top - limits.gridStepBps), top, limits.refineStepBps);
  });
  const refined = searchOrdered(context, cartesian(axes), (candidate) => compareCandidates(candidate, winner.candidate) < 0);
  return { best: refined.winner ?? winner, evaluated: refined.evaluated };
};

const failureReasons = (markets: readonly Market[], grid: SearchResult): string[] => {
  const reasons = ["NO_FEASIBLE_PLAN_IN_SEARCHED_GRID"];
  if (markets.every((market) => market.locked)) {
    reasons.push("ALL_POSITIONS_LOCKED");
  }
  const rejected = grid.rejections;
  if ((rejected.GROSS_CAP ?? 0) > 0) reasons.push("GROSS_REDUCTION_CAP_EXCLUDED_CANDIDATES");
  if ((rejected.COST_CAP ?? 0) > 0) reasons.push("EXECUTION_COST_CAP_EXCLUDED_CANDIDATES");
  if ((rejected.SLIPPAGE_LIMIT ?? 0) > 0) reasons.push("SLIPPAGE_LIMIT_EXCLUDED_CANDIDATES");
  if ((rejected.INSUFFICIENT_LIQUIDITY ?? 0) > 0) reasons.push("INSUFFICIENT_BOOK_DEPTH_FOR_SOME_CANDIDATES");
  const fullClose = markets.map((market) => (market.locked ? 0n : market.absLots)).join(",");
  if (grid.evaluatedKeys.has(fullClose)) reasons.push("CLOSING_EVERY_UNLOCKED_POSITION_STILL_FAILS");
  if (grid.stoppedBy === "CANDIDATE_LIMIT" || grid.stoppedBy === "DEADLINE") reasons.push("SEARCH_BUDGET_EXHAUSTED");
  return reasons;
};

export const solve = (request: SolverRequest): SolverOutcome => {
  if (request.dataIssue !== null) {
    return { status: "STALE_DATA", reasonCodes: [request.dataIssue] };
  }
  if (request.unsupportedReasons.length > 0) {
    return { status: "UNSUPPORTED", reasonCodes: [...request.unsupportedReasons] };
  }
  const started = request.now();
  const limits = request.limits ?? DEFAULT_LIMITS;
  const markets = buildMarkets(request.positions, request.books, request.policy);
  const before = toScenarioResults(request.evaluate([]), request.policy, request.rules);
  if (allMeet(before)) {
    return { status: "NO_ACTION", markets, before, reasonCodes: ["BASELINE_MEETS_POLICY"] };
  }
  const budget: SearchBudget = { maxCandidates: limits.maxCandidates, deadlineAtMs: started + limits.deadlineMs, now: request.now, evaluated: 0 };
  const context = createContext(request, markets, budget);
  const grid = searchOrdered(context, cartesian(markets.map((market) => axis(market, 0, 10_000, limits.gridStepBps))));
  const refined = refine(context, grid, limits);
  const search: SearchMetadata = {
    gridStepBps: limits.gridStepBps,
    refineStepBps: limits.refineStepBps,
    candidatesInGrid: grid.generated,
    candidatesAfterPrefilter: grid.prefiltered,
    candidatesEvaluated: grid.evaluated,
    refinementCandidatesEvaluated: refined.evaluated,
    exhaustiveWithinGrid: grid.stoppedBy === "FIRST_FEASIBLE_IN_OBJECTIVE_ORDER" || grid.stoppedBy === "GRID_EXHAUSTED",
    stoppedBy: grid.stoppedBy,
    elapsedMs: Math.max(0, request.now() - started),
  };
  if (refined.best) {
    return { status: "FEASIBLE", before, best: refined.best, closest: refined.best, markets, search, reasonCodes: ["FEASIBLE_PLAN_FOUND"] };
  }
  return { status: "NO_FEASIBLE_PLAN_FOUND", before, best: null, closest: grid.closest, markets, search, reasonCodes: failureReasons(markets, grid) };
};
