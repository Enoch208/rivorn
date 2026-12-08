import type { Scenario } from "@rivorn/risk-core";
import { formatBps } from "@rivorn/shared";
const capBps = 9_000;
const majorTickBps = 1_000;

function MoveRuler({ move, breached }: { readonly move: number; readonly breached: boolean }) {
  const left = move / capBps * 100 + "%";
  return <div className="move-ruler" aria-hidden="true">
    <div className="ruler-track" data-breached={breached}>
      <div className="ruler-span" style={{ width: left }} />
      {Array.from({ length: capBps / 100 + 1 }, (_, step) => <i key={step} className="ruler-tick"
        data-major={step % 10 === 0} style={{ left: step * 100 / capBps * 100 + "%" }} />)}
      <div className="ruler-marker" style={{ left }} data-edge={move < 400 ? "start" : move > capBps - 400 ? "end" : undefined}>
        <span>{formatBps(move)}</span>
      </div>
    </div>
    <div className="ruler-scale">{Array.from({ length: capBps / majorTickBps + 1 }, (_, index) =>
      <span key={index} style={{ left: index * majorTickBps / capBps * 100 + "%" }}>{formatBps(index * majorTickBps)}</span>)}</div>
  </div>;
}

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
  const scanned = scenario.id === "maintenance-breach" || scenario.id === "adverse-cap";
  const marker = scanned && moveBps !== undefined ? Math.abs(moveBps) : scenario.id === "already-below" ? 0 : undefined;
  return <section className="breaking-point">
    <p className="eyebrow">Modeled breaking point</p>
    <h2>{headline}</h2>
    {marker !== undefined && <MoveRuler move={marker} breached={scenario.id !== "adverse-cap"} />}
    <p className="breaking-detail">{detail}</p>
  </section>;
}
