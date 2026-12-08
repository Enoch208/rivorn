import { type PlanRequest, type Policy, type Scenario } from "@rivorn/risk-core";
import { deepBook, teachingEvaluator, teachingPosition, usd } from "./teaching-model";

export const TEACHING_SCENARIOS: Scenario[] = [
  { id: "scenario-a", label: "SOL -10%, BTC -2%", shockBpsBySymbol: { SOL: -1_000, BTC: -200 } },
  { id: "scenario-b", label: "SOL -2%, BTC -6%", shockBpsBySymbol: { SOL: -200, BTC: -600 } },
];

export const TEACHING_POLICY: Policy = {
  minStressBufferAtoms: usd(150).toString(),
  maxGrossReductionBps: 10_000,
  maxSlippageBps: 100,
  maxExecutionCostAtoms: usd(1_000).toString(),
  lockedSymbols: [],
};

export const teachingRequest = (overrides: Partial<PlanRequest> = {}): PlanRequest => {
  const scenarios = overrides.scenarios ?? TEACHING_SCENARIOS;
  const account = {
    collateralAtoms: usd(1_500),
    positions: [
      { symbol: "SOL", signedLots: 10_000n },
      { symbol: "BTC", signedLots: 10_000n },
    ],
    maintenanceBps: 400n,
  };
  return {
    positions: [teachingPosition("SOL", 10_000n), teachingPosition("BTC", 10_000n)],
    books: [deepBook("SOL"), deepBook("BTC")],
    policy: TEACHING_POLICY,
    evaluate: teachingEvaluator(account, scenarios),
    rules: { permittedRiskTiers: ["safe"] },
    dataIssue: null,
    unsupportedReasons: [],
    now: () => 0,
    snapshotHash: "teaching-fixture",
    environment: "FIXTURE_REPLAY",
    scenarios,
    createdAtMs: 0,
    validForMs: 60_000,
    ...overrides,
  };
};
