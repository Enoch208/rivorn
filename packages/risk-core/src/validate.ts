import { absBig, toBig } from "@rivorn/shared";
import { reducingSide } from "./liquidity";
import type { Position, Reduction } from "./schemas";

export type ReductionIssue =
  | "POSITION_MISSING"
  | "POSITION_FLAT"
  | "SIDE_WOULD_INCREASE_EXPOSURE"
  | "SIZE_EXCEEDS_POSITION"
  | "ZERO_SIZE"
  | "NOT_REDUCE_ONLY"
  | "MIN_FILL_EXCEEDS_SIZE"
  | "PRICE_LIMIT_INVALID";

export interface ReductionCheck {
  readonly symbol: string;
  readonly issues: readonly ReductionIssue[];
}

export const validateReduction = (reduction: Reduction, positions: readonly Position[]): ReductionCheck => {
  const issues: ReductionIssue[] = [];
  const position = positions.find((candidate) => candidate.symbol === reduction.symbol);
  const lots = toBig(reduction.baseLots);
  if (lots <= 0n) issues.push("ZERO_SIZE");
  if (reduction.reduceOnly !== true) issues.push("NOT_REDUCE_ONLY");
  if (toBig(reduction.minimumFillLots) > lots) issues.push("MIN_FILL_EXCEEDS_SIZE");
  if (toBig(reduction.priceLimitTicks) <= 0n) issues.push("PRICE_LIMIT_INVALID");
  if (!position) {
    issues.push("POSITION_MISSING");
    return { symbol: reduction.symbol, issues };
  }
  const signed = toBig(position.signedBaseLots);
  if (signed === 0n) {
    issues.push("POSITION_FLAT");
    return { symbol: reduction.symbol, issues };
  }
  if (reducingSide(signed) !== reduction.side) issues.push("SIDE_WOULD_INCREASE_EXPOSURE");
  if (lots > absBig(signed)) issues.push("SIZE_EXCEEDS_POSITION");
  return { symbol: reduction.symbol, issues };
};

export const validateReductions = (reductions: readonly Reduction[], positions: readonly Position[]): ReductionCheck[] =>
  reductions.map((reduction) => validateReduction(reduction, positions));
