import {
  type Candidate,
  type FillCache,
  type Market,
  type Rejection,
  assembleCandidate,
  candidateFills,
  compareCandidates,
} from "./candidates";
import { type EvaluationRules, type Evaluator, allMeet, toScenarioResults, worstSurplus } from "./outcome";
import type { Policy, ScenarioResult, SearchMetadata } from "./schemas";

export interface EvaluatedCandidate {
  readonly candidate: Candidate;
  readonly results: readonly ScenarioResult[];
  readonly worstSurplusAtoms: bigint;
  readonly feasible: boolean;
}

export interface SearchBudget {
  readonly maxCandidates: number;
  readonly deadlineAtMs: number;
  readonly now: () => number;
  evaluated: number;
}

export interface SearchContext {
  readonly markets: readonly Market[];
  readonly policy: Policy;
  readonly rules: EvaluationRules;
  readonly evaluate: Evaluator;
  readonly fills: FillCache;
  readonly grossCapAtoms: bigint;
  readonly budget: SearchBudget;
}

export interface SearchResult {
  readonly winner: EvaluatedCandidate | null;
  readonly closest: EvaluatedCandidate | null;
  readonly generated: number;
  readonly prefiltered: number;
  readonly evaluated: number;
  readonly stoppedBy: SearchMetadata["stoppedBy"];
  readonly rejections: Readonly<Partial<Record<Rejection, number>>>;
  readonly evaluatedKeys: ReadonlySet<string>;
}

export const lotsKey = (lots: readonly bigint[]): string => lots.join(",");

export const evaluateCandidate = (context: SearchContext, candidate: Candidate): EvaluatedCandidate => {
  const results = toScenarioResults(context.evaluate(candidateFills(candidate)), context.policy, context.rules);
  return { candidate, results, worstSurplusAtoms: worstSurplus(results), feasible: allMeet(results) };
};

export const searchOrdered = (
  context: SearchContext,
  vectors: readonly (readonly bigint[])[],
  accept: (candidate: Candidate) => boolean = () => true,
): SearchResult => {
  const rejections: Partial<Record<Rejection, number>> = {};
  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  for (const lots of vectors) {
    const key = lotsKey(lots);
    if (seen.has(key) || lots.every((value) => value === 0n)) {
      continue;
    }
    seen.add(key);
    const assembled = assembleCandidate(context.markets, lots, context.fills, context.policy, context.grossCapAtoms);
    if ("rejection" in assembled) {
      rejections[assembled.rejection] = (rejections[assembled.rejection] ?? 0) + 1;
      continue;
    }
    if (accept(assembled.candidate)) {
      candidates.push(assembled.candidate);
    }
  }
  candidates.sort(compareCandidates);
  let closest: EvaluatedCandidate | null = null;
  let evaluated = 0;
  const evaluatedKeys = new Set<string>();
  for (const candidate of candidates) {
    if (context.budget.evaluated >= context.budget.maxCandidates) {
      return { winner: null, closest, generated: seen.size, prefiltered: candidates.length, evaluated, stoppedBy: "CANDIDATE_LIMIT", rejections, evaluatedKeys };
    }
    if (context.budget.now() > context.budget.deadlineAtMs) {
      return { winner: null, closest, generated: seen.size, prefiltered: candidates.length, evaluated, stoppedBy: "DEADLINE", rejections, evaluatedKeys };
    }
    const result = evaluateCandidate(context, candidate);
    context.budget.evaluated += 1;
    evaluated += 1;
    evaluatedKeys.add(lotsKey(candidate.lots));
    if (result.feasible) {
      return { winner: result, closest: result, generated: seen.size, prefiltered: candidates.length, evaluated, stoppedBy: "FIRST_FEASIBLE_IN_OBJECTIVE_ORDER", rejections, evaluatedKeys };
    }
    if (closest === null || result.worstSurplusAtoms > closest.worstSurplusAtoms) {
      closest = result;
    }
  }
  return { winner: null, closest, generated: seen.size, prefiltered: candidates.length, evaluated, stoppedBy: "GRID_EXHAUSTED", rejections, evaluatedKeys };
};

export const cartesian = (axes: readonly (readonly bigint[])[]): bigint[][] =>
  axes.reduce<bigint[][]>(
    (rows, axis) => rows.flatMap((row) => axis.map((value) => [...row, value])),
    [[]],
  );
