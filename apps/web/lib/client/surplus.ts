import type { Scenario, ScenarioResult } from "@rivorn/risk-core";
import { toBig } from "@rivorn/shared";

export function surplusRows(scenarios: readonly Scenario[], before: readonly ScenarioResult[],
  projected: readonly ScenarioResult[], observed: readonly ScenarioResult[] = []) {
  const amounts = (rows: readonly ScenarioResult[]) => new Map(rows.map(row => [row.scenarioId, toBig(row.maintenanceSurplusAtoms)]));
  const prior = amounts(before);
  const next = amounts(projected);
  const actual = amounts(observed);
  const labels = new Map(scenarios.map(row => [row.id, row.label]));
  const ids = new Set([...labels.keys(), ...prior.keys(), ...next.keys(), ...actual.keys()]);
  return Array.from(ids, id => ({ id, label: labels.get(id) ?? id, before: prior.get(id), projected: next.get(id), observed: actual.get(id) }));
}
