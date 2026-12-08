import { BPS_DENOMINATOR, MICRO_DENOMINATOR, ceilDiv, floorDiv, maxBig, toBig } from "@rivorn/shared";
import type { Book, OrderSide, Position } from "./schemas";

export type FillEstimate =
  | {
      readonly ok: true;
      readonly side: OrderSide;
      readonly baseLots: bigint;
      readonly quoteAtoms: bigint;
      readonly expectedFillPriceTicks: bigint;
      readonly worstLevelPriceTicks: bigint;
      readonly priceLimitTicks: bigint;
      readonly notionalAtMarkAtoms: bigint;
      readonly feeAtoms: bigint;
      readonly costAtoms: bigint;
    }
  | { readonly ok: false; readonly reason: "INSUFFICIENT_LIQUIDITY" | "SLIPPAGE_LIMIT" | "INVALID_PRICE_LIMIT" };

export const reducingSide = (signedBaseLots: bigint): OrderSide => (signedBaseLots > 0n ? "SELL" : "BUY");

export const priceLimitTicks = (side: OrderSide, markPriceTicks: bigint, maxSlippageBps: number): bigint => {
  const bps = BigInt(maxSlippageBps);
  return side === "SELL"
    ? ceilDiv(markPriceTicks * (BPS_DENOMINATOR - bps), BPS_DENOMINATOR)
    : floorDiv(markPriceTicks * (BPS_DENOMINATOR + bps), BPS_DENOMINATOR);
};

const withinLimit = (side: OrderSide, priceTicks: bigint, limitTicks: bigint): boolean =>
  side === "SELL" ? priceTicks >= limitTicks : priceTicks <= limitTicks;

export const estimateFill = (
  position: Position,
  book: Book,
  baseLots: bigint,
  maxSlippageBps: number,
): FillEstimate => {
  const signed = toBig(position.signedBaseLots);
  const side = reducingSide(signed);
  const mark = toBig(position.markPriceTicks);
  const tickSize = toBig(position.tickSize);
  const limit = priceLimitTicks(side, mark, maxSlippageBps);
  if (limit <= 0n) {
    return { ok: false, reason: "INVALID_PRICE_LIMIT" };
  }
  const levels = side === "SELL" ? book.bids : book.asks;
  let remaining = baseLots;
  let quoteAtoms = 0n;
  let worst = 0n;
  for (const level of levels) {
    if (remaining === 0n) {
      break;
    }
    const price = toBig(level.priceTicks);
    if (!withinLimit(side, price, limit)) {
      return { ok: false, reason: "SLIPPAGE_LIMIT" };
    }
    const take = remaining < toBig(level.baseLots) ? remaining : toBig(level.baseLots);
    quoteAtoms += take * price * tickSize;
    remaining -= take;
    worst = price;
  }
  if (remaining > 0n) {
    return { ok: false, reason: "INSUFFICIENT_LIQUIDITY" };
  }
  const lotTicks = baseLots * tickSize;
  const expected = side === "SELL" ? floorDiv(quoteAtoms, lotTicks) : ceilDiv(quoteAtoms, lotTicks);
  const notionalAtMark = baseLots * mark * tickSize;
  const feeAtoms = ceilDiv(quoteAtoms * BigInt(position.takerFeeMicro), MICRO_DENOMINATOR);
  const priceCost = side === "SELL" ? notionalAtMark - quoteAtoms : quoteAtoms - notionalAtMark;
  return {
    ok: true,
    side,
    baseLots,
    quoteAtoms,
    expectedFillPriceTicks: expected,
    worstLevelPriceTicks: worst,
    priceLimitTicks: limit,
    notionalAtMarkAtoms: notionalAtMark,
    feeAtoms,
    costAtoms: maxBig(priceCost, 0n) + feeAtoms,
  };
};
