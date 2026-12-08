import { createPhoenixEvaluator, positionsOf, unsupportedReasons, type Snapshot } from "@rivorn/phoenix-adapter";
import { findBreakingPoint, surplusOf, type Scenario } from "@rivorn/risk-core";

export function liveStressScenario(snapshot: Snapshot): Scenario {
  const positions = positionsOf(snapshot);
  const reasons = unsupportedReasons(snapshot);
  if (positions.length && (reasons.includes("SPOT_COLLATERAL_PRESENT") || reasons.includes("NATIVE_SOL_COLLATERAL_PRESENT"))) {
    return { id: "unmodeled-collateral", label: "Current marks", shockBpsBySymbol: {} };
  }

  try {
    return findBreakingPoint(positions, scenario => {
      const [outcome] = createPhoenixEvaluator(snapshot, [scenario])([]);
      if (!outcome) throw new Error("Phoenix returned no margin outcome for the adverse move.");
      return surplusOf(outcome);
    });
  } catch (error) {
    if (error instanceof Error && error.message.endsWith("does not produce a positive in-range tick price")) {
      return { id: "tick-limit", label: "Current marks", shockBpsBySymbol: {} };
    }
    throw error;
  }
}
