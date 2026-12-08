import { canonicalHash } from "@rivorn/shared";
import { fullCloseBaseline, proRataBaseline } from "./baselines";
import { type Market, grossNotionalAtoms } from "./candidates";
import { allMeet, toScenarioResults } from "./outcome";
import type { Plan, ResidualState } from "./plan-schema";
import { MODEL_VERSION, type Reduction, type Scenario, type ScenarioResult } from "./schemas";
import { type EvaluatedCandidate, type SearchBudget } from "./search";
import { type SolverRequest, createContext, solve } from "./solver";
import { compare, summarize, summarizeBaseline } from "./summary";

export interface PlanRequest extends SolverRequest {
  readonly snapshotHash: string;
  readonly environment: string;
  readonly scenarios: readonly Scenario[];
  readonly createdAtMs: number;
  readonly validForMs: number;
}

const orderActions = (best: EvaluatedCandidate): Reduction[] =>
  [...best.candidate.fills]
    .sort((left, right) =>
      left.notionalAtMarkAtoms !== right.notionalAtMarkAtoms
        ? left.notionalAtMarkAtoms > right.notionalAtMarkAtoms ? -1 : 1
        : left.symbol < right.symbol ? -1 : 1,
    )
    .map((fill) => ({
      symbol: fill.symbol,
      side: fill.side,
      baseLots: fill.baseLots.toString(),
      priceLimitTicks: fill.priceLimitTicks.toString(),
      reduceOnly: true,
      minimumFillLots: fill.baseLots.toString(),
      expectedFillPriceTicks: fill.expectedFillPriceTicks.toString(),
      worstLevelPriceTicks: fill.worstLevelPriceTicks.toString(),
      notionalAtMarkAtoms: fill.notionalAtMarkAtoms.toString(),
      feeAtoms: fill.feeAtoms.toString(),
      costAtoms: fill.costAtoms.toString(),
    }));

const residualStates = (request: PlanRequest, actions: readonly Reduction[]): ResidualState[] =>
  actions.slice(0, -1).map((_, index) => {
    const filled = actions.slice(0, index + 1);
    const results = toScenarioResults(
      request.evaluate(
        filled.map((action) => ({
          symbol: action.symbol,
          side: action.side,
          baseLots: BigInt(action.baseLots),
          priceTicks: BigInt(action.expectedFillPriceTicks),
          feeAtoms: BigInt(action.feeAtoms),
        })),
      ),
      request.policy,
      request.rules,
    );
    return { filledSymbols: filled.map((action) => action.symbol), results, meetsPolicy: allMeet(results) };
  });

const comparisonFor = (request: PlanRequest, markets: readonly Market[], best: EvaluatedCandidate | null, evaluatedCount: number) => {
  const budget: SearchBudget = { maxCandidates: 1_000, deadlineAtMs: request.now() + 5_000, now: request.now, evaluated: 0 };
  const context = createContext(request, markets, budget);
  const rivorn = best
    ? summarize("RIVORN", markets, best, { feasible: true, reason: null, trimBps: null, candidatesEvaluated: evaluatedCount, granularity: "5% grid per position, refined at 1%" })
    : null;
  return compare(
    rivorn,
    summarizeBaseline("PRO_RATA", markets, proRataBaseline(context), "equal % of every unlocked position, 1% steps"),
    summarizeBaseline("FULL_CLOSE", markets, fullCloseBaseline(context), "close every unlocked position"),
  );
};

export const planRecovery = (request: PlanRequest): Plan => {
  const outcome = solve(request);
  const policyHash = canonicalHash(request.policy);
  const scenarioSetHash = canonicalHash(request.scenarios);
  const base = {
    schemaVersion: 1 as const,
    environment: request.environment,
    snapshotHash: request.snapshotHash,
    policyHash,
    scenarioSetHash,
    modelVersion: MODEL_VERSION,
    objective: "MIN_GROSS_REDUCED_THEN_COST_THEN_ORDER_COUNT_THEN_SYMBOL" as const,
    createdAtMs: request.createdAtMs,
    expiresAtMs: request.createdAtMs + request.validForMs,
  };
  const emptySearch = { gridStepBps: 0, refineStepBps: 0, candidatesInGrid: 0, candidatesAfterPrefilter: 0, candidatesEvaluated: 0, refinementCandidatesEvaluated: 0, exhaustiveWithinGrid: false, stoppedBy: "NOT_RUN" as const, elapsedMs: 0 };
  const zero = "0";
  if (!("markets" in outcome)) {
    const before: ScenarioResult[] = "before" in outcome ? [...outcome.before] : [];
    const id = `plan_${canonicalHash({ ...base, status: outcome.status, actions: [] }).slice(0, 16)}`;
    return { ...base, id, status: outcome.status, actions: [], before, projectedAfter: before, grossExposureBeforeAtoms: zero, grossExposureReducedAtoms: zero, grossExposureRetainedAtoms: zero, estimatedExecutionCostAtoms: zero, search: emptySearch, comparison: null, residualStates: [], closestCandidate: null, reasonCodes: [...outcome.reasonCodes] };
  }
  const gross = grossNotionalAtoms(outcome.markets);
  const best = outcome.best;
  const actions = best ? orderActions(best) : [];
  const evaluatedCount = outcome.search.candidatesEvaluated + outcome.search.refinementCandidatesEvaluated;
  const comparison = comparisonFor(request, outcome.markets, best, evaluatedCount);
  const closestCandidate = best || !outcome.closest
    ? null
    : summarize("RIVORN", outcome.markets, outcome.closest, { feasible: false, reason: "CLOSEST_EVALUATED_CANDIDATE", trimBps: null, candidatesEvaluated: evaluatedCount, granularity: "5% grid per position" });
  const reduced = best?.candidate.grossReducedAtoms ?? 0n;
  const id = `plan_${canonicalHash({ ...base, status: outcome.status, actions }).slice(0, 16)}`;
  return {
    ...base,
    id,
    status: outcome.status,
    actions,
    before: [...outcome.before],
    projectedAfter: best ? [...best.results] : [],
    grossExposureBeforeAtoms: gross.toString(),
    grossExposureReducedAtoms: reduced.toString(),
    grossExposureRetainedAtoms: (gross - reduced).toString(),
    estimatedExecutionCostAtoms: (best?.candidate.costAtoms ?? 0n).toString(),
    search: outcome.search,
    comparison,
    residualStates: residualStates(request, actions),
    closestCandidate,
    reasonCodes: [...outcome.reasonCodes],
  };
};

export const planFingerprint = (plan: Plan): string => canonicalHash({ ...plan, search: { ...plan.search, elapsedMs: 0 } });
