import { absBig, toBig } from "@rivorn/shared";
import { type FillEstimate, estimateFill } from "./liquidity";
import type { CandidateFill } from "./outcome";
import type { Book, Policy, Position } from "./schemas";

export type OkFill = Extract<FillEstimate, { ok: true }> & { readonly symbol: string };

export interface Market {
  readonly position: Position;
  readonly book: Book;
  readonly absLots: bigint;
  readonly locked: boolean;
}

export interface Candidate {
  readonly lots: readonly bigint[];
  readonly fills: readonly OkFill[];
  readonly grossReducedAtoms: bigint;
  readonly costAtoms: bigint;
  readonly orderCount: number;
}

export type Rejection = "LOCKED" | "GROSS_CAP" | "COST_CAP" | "INSUFFICIENT_LIQUIDITY" | "SLIPPAGE_LIMIT" | "INVALID_PRICE_LIMIT";

export const buildMarkets = (positions: readonly Position[], books: readonly Book[], policy: Policy): Market[] =>
  [...positions]
    .filter((position) => toBig(position.signedBaseLots) !== 0n)
    .sort((left, right) => (left.symbol < right.symbol ? -1 : left.symbol > right.symbol ? 1 : 0))
    .map((position) => {
      const book = books.find((candidate) => candidate.symbol === position.symbol);
      if (!book) {
        throw new Error(`missing order book for ${position.symbol}`);
      }
      return {
        position,
        book,
        absLots: absBig(toBig(position.signedBaseLots)),
        locked: policy.lockedSymbols.includes(position.symbol),
      };
    });

export const marketNotionalAtoms = (market: Market): bigint =>
  market.absLots * toBig(market.position.markPriceTicks) * toBig(market.position.tickSize);

export const grossNotionalAtoms = (markets: readonly Market[]): bigint =>
  markets.reduce((total, market) => total + marketNotionalAtoms(market), 0n);

export const lotsAtBps = (absLots: bigint, bps: number): bigint => (absLots * BigInt(bps)) / 10_000n;

export class FillCache {
  private readonly cache = new Map<string, FillEstimate>();

  public constructor(private readonly maxSlippageBps: number) {}

  public get(market: Market, lots: bigint): FillEstimate {
    const key = `${market.position.symbol}:${lots}`;
    const cached = this.cache.get(key);
    if (cached) {
      return cached;
    }
    const estimate = estimateFill(market.position, market.book, lots, this.maxSlippageBps);
    this.cache.set(key, estimate);
    return estimate;
  }
}

export const assembleCandidate = (
  markets: readonly Market[],
  lots: readonly bigint[],
  fills: FillCache,
  policy: Policy,
  grossCapAtoms: bigint,
): { candidate: Candidate } | { rejection: Rejection } => {
  const okFills: OkFill[] = [];
  let gross = 0n;
  let cost = 0n;
  for (const [index, market] of markets.entries()) {
    const quantity = lots[index] ?? 0n;
    if (quantity === 0n) {
      continue;
    }
    if (market.locked) {
      return { rejection: "LOCKED" };
    }
    const estimate = fills.get(market, quantity);
    if (!estimate.ok) {
      return { rejection: estimate.reason };
    }
    okFills.push({ ...estimate, symbol: market.position.symbol });
    gross += estimate.notionalAtMarkAtoms;
    cost += estimate.costAtoms;
  }
  if (gross > grossCapAtoms) {
    return { rejection: "GROSS_CAP" };
  }
  if (cost > toBig(policy.maxExecutionCostAtoms)) {
    return { rejection: "COST_CAP" };
  }
  return { candidate: { lots, fills: okFills, grossReducedAtoms: gross, costAtoms: cost, orderCount: okFills.length } };
};

export const compareCandidates = (left: Candidate, right: Candidate): number => {
  if (left.grossReducedAtoms !== right.grossReducedAtoms) {
    return left.grossReducedAtoms < right.grossReducedAtoms ? -1 : 1;
  }
  if (left.costAtoms !== right.costAtoms) {
    return left.costAtoms < right.costAtoms ? -1 : 1;
  }
  if (left.orderCount !== right.orderCount) {
    return left.orderCount - right.orderCount;
  }
  for (const [index, lots] of left.lots.entries()) {
    const other = right.lots[index] ?? 0n;
    if (lots !== other) {
      return lots < other ? -1 : 1;
    }
  }
  return 0;
};

export const candidateFills = (candidate: Candidate): CandidateFill[] =>
  candidate.fills.map((fill) => ({
    symbol: fill.symbol,
    side: fill.side,
    baseLots: fill.baseLots,
    priceTicks: fill.expectedFillPriceTicks,
    feeAtoms: fill.feeAtoms,
  }));
