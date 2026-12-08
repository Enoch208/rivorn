import type { Scenario } from "@rivorn/risk-core";
import { formatBps } from "@rivorn/shared";
import { Panel } from "@/components/ui/Panel";

export function BreakingPointPanel({ scenario }: { readonly scenario: Scenario }) {
  const moveBps = Object.values(scenario.shockBpsBySymbol)[0];
  let headline: string;
  let detail: string;
  switch (scenario.id) {
    case "maintenance-breach":
    case "adverse-cap": {
      if (!moveBps) throw new Error("The live stress preset is missing its adverse move.");
      const move = formatBps(Math.abs(moveBps));
      headline = scenario.id === "maintenance-breach"
        ? `Falls below maintenance margin at a ${move} adverse move`
        : `Stays at or above maintenance margin through a ${move} adverse move`;
      detail = "Tested in 1% steps. Prices fall for longs and rise for shorts. You can edit this move in Stress.";
      break;
    }
    case "already-below":
      headline = "Already below maintenance margin";
      detail = "Stress starts at the current marks.";
      break;
    case "no-positions":
      headline = "No open positions to stress";
      detail = "This cross-margin account has no open perpetual positions.";
      break;
    case "unmodeled-collateral":
      headline = "Breaking point unavailable";
      detail = "This account holds collateral outside the USDC model.";
      break;
    case "tick-limit":
      headline = "The scan reached a market’s price limit";
      detail = "A stressed mark falls outside the Phoenix tick range before a breach. Stress starts at the current marks.";
      break;
    default:
      return null;
  }
  return <Panel eyebrow="Modeled breaking point" title={headline}><p className="helper">{detail}</p></Panel>;
}
