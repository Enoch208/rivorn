import type { Policy, ScenarioResult } from "./schemas";
import { toBig } from "@rivorn/shared";

export interface CandidateFill {
  readonly symbol: string;
  readonly side: "BUY" | "SELL";
  readonly baseLots: bigint;
  readonly priceTicks: bigint;
  readonly feeAtoms: bigint;
}

export interface ScenarioOutcome {
  readonly scenarioId: string;
  readonly effectiveCollateralAtoms: bigint;
  readonly maintenanceMarginAtoms: bigint;
  readonly riskTier: string;
}

export type Evaluator = (fills: readonly CandidateFill[]) => readonly ScenarioOutcome[];

export interface EvaluationRules {
  readonly permittedRiskTiers: readonly string[];
}

export const surplusOf = (outcome: ScenarioOutcome): bigint =>
  outcome.effectiveCollateralAtoms - outcome.maintenanceMarginAtoms;

export const toScenarioResults = (
  outcomes: readonly ScenarioOutcome[],
  policy: Policy,
  rules: EvaluationRules,
): ScenarioResult[] => {
  const minimum = toBig(policy.minStressBufferAtoms);
  return outcomes.map((outcome) => {
    const surplus = surplusOf(outcome);
    return {
      scenarioId: outcome.scenarioId,
      maintenanceSurplusAtoms: surplus.toString(),
      effectiveCollateralAtoms: outcome.effectiveCollateralAtoms.toString(),
      maintenanceMarginAtoms: outcome.maintenanceMarginAtoms.toString(),
      riskTier: outcome.riskTier,
      meetsPolicy: surplus >= minimum && rules.permittedRiskTiers.includes(outcome.riskTier),
    };
  });
};

export const allMeet = (results: readonly ScenarioResult[]): boolean =>
  results.length > 0 && results.every((result) => result.meetsPolicy);

export const worstSurplus = (results: readonly ScenarioResult[]): bigint =>
  results.reduce(
    (worst, result) => {
      const surplus = toBig(result.maintenanceSurplusAtoms);
      return worst === null || surplus < worst ? surplus : worst;
    },
    null as bigint | null,
  ) ?? 0n;
