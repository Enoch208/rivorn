import { canonicalHash } from "@rivorn/shared";
import { fullCloseBaseline, proRataBaseline } from "./baselines";
import { type Market, grossNotionalAtoms } from "./candidates";
import { closeLargestFirstBaseline, doNothingCandidate } from "./manual-baselines";
import { allMeet, toScenarioResults } from "./outcome";
import type { Plan, ResidualState } from "./plan-schema";
import { MODEL_VERSION, type Reduction, type Scenario, type SearchMetadata } from "./schemas";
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

const comparisonFor = (request: PlanRequest, markets: readonly Market[], before: EvaluatedCandidate, best: EvaluatedCandidate | null, evaluatedCount: number) => {
  const budget: SearchBudget = { maxCandidates: 1_000, deadlineAtMs: request.now() + 5_000, now: request.now, evaluated: 0 };
  const context = createContext(request, markets, budget);
  const rivorn = best
    ? summarize("RIVORN", markets, best, { feasible: true, reason: null, trimBps: null, candidatesEvaluated: evaluatedCount, granularity: "5% grid per position, refined at 1%" })
    : null;
  const proRata = before.feasible
    ? { feasible: true as const, evaluated: before, trimBps: 0, candidatesEvaluated: 0 }
    : proRataBaseline(context);
  const comparison = compare(
    rivorn,
    summarizeBaseline("PRO_RATA", markets, proRata, "equal % of every unlocked position, 1% steps"),
    summarizeBaseline("FULL_CLOSE", markets, fullCloseBaseline(context), "close every unlocked position"),
  );
  return {
    ...comparison,
    doNothing: summarize("DO_NOTHING", markets, before, {
      feasible: before.feasible, reason: before.feasible ? null : "The current positions miss the policy.",
      trimBps: 0, candidatesEvaluated: 1, granularity: "current positions at the captured marks",
    }),
    closeLargestFirst: closeLargestFirstBaseline(context, before),
  };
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
  const emptySearch: SearchMetadata = { gridStepBps: 0, refineStepBps: 0, candidatesInGrid: 0, candidatesAfterPrefilter: 0, candidatesEvaluated: 0, refinementCandidatesEvaluated: 0, exhaustiveWithinGrid: false, stoppedBy: "NOT_RUN", elapsedMs: 0 };
  const zero = "0";
  if (!("markets" in outcome)) {
    const id = `plan_${canonicalHash({ ...base, status: outcome.status, actions: [] }).slice(0, 16)}`;
    return { ...base, id, status: outcome.status, actions: [], before: [], projectedAfter: [], grossExposureBeforeAtoms: zero, grossExposureReducedAtoms: zero, grossExposureRetainedAtoms: zero, estimatedExecutionCostAtoms: zero, search: emptySearch, comparison: null, residualStates: [], closestCandidate: null, reasonCodes: [...outcome.reasonCodes] };
  }
  const gross = grossNotionalAtoms(outcome.markets);
  const before = doNothingCandidate(outcome.markets, outcome.before);
  const best = outcome.status === "NO_ACTION" ? before : outcome.best;
  const search = outcome.status === "NO_ACTION" ? emptySearch : outcome.search;
  const actions = best ? orderActions(best) : [];
  const evaluatedCount = search.candidatesEvaluated + search.refinementCandidatesEvaluated;
  const comparison = comparisonFor(request, outcome.markets, before, best, evaluatedCount);
  const closestCandidate = outcome.status === "NO_ACTION" || best || !outcome.closest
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
    search,
    comparison,
    residualStates: residualStates(request, actions),
    closestCandidate,
    reasonCodes: [...outcome.reasonCodes],
  };
};

export const planFingerprint = (plan: Plan): string => canonicalHash({ ...plan, search: { ...plan.search, elapsedMs: 0 } });
