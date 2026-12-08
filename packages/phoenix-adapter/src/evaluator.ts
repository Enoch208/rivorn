import {
  type MarginScenario,
  type MarginSimulationAction,
  type MarketParams,
  type SubaccountMarginInputs,
  type SubaccountMarginResult,
  createMarginCalculator,
} from "@ellipsis-labs/rise";
import type { CandidateFill, EvaluationRules, Evaluator, Scenario, ScenarioOutcome } from "@rivorn/risk-core";
import type { Snapshot } from "./schemas";

export const PHOENIX_RULES: EvaluationRules = { permittedRiskTiers: ["safe", "atRisk", "cancellable"] };

const sdkMarkets = (snapshot: Snapshot): MarketParams[] => snapshot.marketParams.map((market) => ({ ...market }));

const sdkInputs = (snapshot: Snapshot): SubaccountMarginInputs => snapshot.marginInputs as SubaccountMarginInputs;

export const calculatorFor = (snapshot: Snapshot) => createMarginCalculator(sdkMarkets(snapshot), []);

const toScenario = (snapshot: Snapshot, scenario: Scenario): MarginScenario => {
  const known = new Set(snapshot.marketParams.map((market) => market.symbol));
  const actions: MarginSimulationAction[] = Object.entries(scenario.shockBpsBySymbol)
    .filter(([symbol, bps]) => bps !== 0 && known.has(symbol))
    .sort(([left], [right]) => (left < right ? -1 : 1))
    .map(([symbol, bps]) => ({ type: "moveMarkPrice", symbol, percentDeltaBps: String(bps) }));
  return { label: scenario.id, actions };
};

const toFillAction = (fill: CandidateFill): MarginSimulationAction => ({
  type: "fillPosition",
  symbol: fill.symbol,
  side: fill.side === "SELL" ? "ask" : "bid",
  baseLots: fill.baseLots.toString(),
  priceTicks: fill.priceTicks.toString(),
  feeQuoteLots: fill.feeAtoms.toString(),
});

const outcomeOf = (scenarioId: string, margin: SubaccountMarginResult): ScenarioOutcome => ({
  scenarioId,
  effectiveCollateralAtoms: BigInt(margin.margin.effectiveCollateralQuoteLots),
  maintenanceMarginAtoms: BigInt(margin.margin.maintenanceMarginQuoteLots),
  riskTier: margin.margin.riskTier,
});

export const assertScenarioSymbols = (snapshot: Snapshot, scenarios: readonly Scenario[]): void => {
  const known = new Set(snapshot.marketParams.map((market) => market.symbol));
  for (const scenario of scenarios) {
    for (const symbol of Object.keys(scenario.shockBpsBySymbol)) {
      if (!known.has(symbol)) {
        throw new Error(`scenario ${scenario.id} shocks ${symbol}, which is not in the snapshot`);
      }
    }
  }
};

export const createPhoenixEvaluator = (snapshot: Snapshot, scenarios: readonly Scenario[]): Evaluator => {
  assertScenarioSymbols(snapshot, scenarios);
  const calculator = calculatorFor(snapshot);
  const sdkScenarios = scenarios.map((scenario) => toScenario(snapshot, scenario));
  const subaccount = sdkInputs(snapshot);
  return (fills: readonly CandidateFill[]) => {
    const result = calculator.simulateMarginScenarios({
      subaccount,
      baseActions: fills.map(toFillAction),
      scenarios: sdkScenarios,
      marginMode: "cross",
    });
    return result.scenarios.map((scenario) => outcomeOf(scenario.label, scenario.simulation.after));
  };
};

export const currentMargin = (snapshot: Snapshot): SubaccountMarginResult =>
  calculatorFor(snapshot).computeSubaccountMarginFromInputs(sdkInputs(snapshot));
