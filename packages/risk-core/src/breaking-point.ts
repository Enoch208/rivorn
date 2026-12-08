import type { Position, Scenario } from "./schemas";

const ADVERSE_MOVE_CAP_BPS = 9_000;

type BreakingPointScenario = Scenario & {
  id: "already-below" | "maintenance-breach" | "adverse-cap" | "no-positions";
};

export function findBreakingPoint(
  positions: readonly Pick<Position, "symbol" | "signedBaseLots">[],
  maintenanceSurplus: (scenario: Scenario) => bigint,
): BreakingPointScenario {
  const held = positions.flatMap(({ symbol, signedBaseLots }) => {
    const lots = BigInt(signedBaseLots);
    return lots === 0n ? [] : [{ symbol, direction: lots > 0n ? -1 : 1 }];
  });
  if (!held.length) return { id: "no-positions", label: "Current marks", shockBpsBySymbol: {} };

  const current = { id: "already-below", label: "Current marks", shockBpsBySymbol: {} } as const;
  if (maintenanceSurplus(current) < 0n) return current;

  const shocksAt = (bps: number) => Object.fromEntries(held.map(({ symbol, direction }) => [symbol, direction * bps] as const));
  for (let bps = 100; bps <= ADVERSE_MOVE_CAP_BPS; bps += 100) {
    const scenario = { id: "maintenance-breach", label: "Adverse move", shockBpsBySymbol: shocksAt(bps) } as const;
    if (maintenanceSurplus(scenario) < 0n) return scenario;
  }
  return { id: "adverse-cap", label: "Adverse move", shockBpsBySymbol: shocksAt(ADVERSE_MOVE_CAP_BPS) };
}
