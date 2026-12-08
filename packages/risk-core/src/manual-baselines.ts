import { type Market, type Rejection, assembleCandidate, marketNotionalAtoms } from "./candidates";
import { allMeet, worstSurplus } from "./outcome";
import type { ScenarioResult } from "./schemas";
import { type EvaluatedCandidate, type SearchContext, evaluateCandidate } from "./search";
import { summarize } from "./summary";

export const doNothingCandidate = (markets: readonly Market[], before: readonly ScenarioResult[]): EvaluatedCandidate => ({
  candidate: { lots: markets.map(() => 0n), fills: [], grossReducedAtoms: 0n, costAtoms: 0n, orderCount: 0 },
  results: before,
  feasible: allMeet(before),
  worstSurplusAtoms: worstSurplus(before),
});

const rejectionDetails: Record<Rejection, string> = {
  LOCKED: "includes a locked position",
  GROSS_CAP: "exceeds the gross reduction cap",
  COST_CAP: "exceeds the modeled cost cap",
  INSUFFICIENT_LIQUIDITY: "exceeds available book depth",
  SLIPPAGE_LIMIT: "exceeds the slippage limit",
  INVALID_PRICE_LIMIT: "has an invalid price limit",
};

export const closeLargestFirstBaseline = (context: SearchContext, before: EvaluatedCandidate) => {
  const markets = context.markets.toSorted((left, right) => {
    const leftNotional = marketNotionalAtoms(left);
    const rightNotional = marketNotionalAtoms(right);
    if (leftNotional !== rightNotional) return leftNotional > rightNotional ? -1 : 1;
    if (left.position.symbol === right.position.symbol) return 0;
    return left.position.symbol < right.position.symbol ? -1 : 1;
  });
  const closedSymbols: string[] = [];
  let last = before;
  let reason = "All positions are locked.";
  for (const [index, market] of markets.entries()) {
    if (last.feasible) break;
    if (market.locked) continue;
    const lots = last.candidate.lots.with(index, market.absLots);
    const prefix = assembleCandidate(markets, lots, context.fills, context.policy, context.grossCapAtoms);
    if ("rejection" in prefix) {
      reason = `The prefix ending at ${market.position.symbol} ${rejectionDetails[prefix.rejection]}.`;
      break;
    }
    last = evaluateCandidate(context, prefix.candidate);
    closedSymbols.push(market.position.symbol);
    reason = "Closing every unlocked position still misses the policy.";
  }
  return {
    ...summarize("CLOSE_LARGEST_FIRST", markets, last, {
      feasible: last.feasible, reason: last.feasible ? null : reason, trimBps: null,
      candidatesEvaluated: closedSymbols.length, granularity: "whole unlocked positions, largest mark notional first",
    }),
    closedSymbols,
  };
};
