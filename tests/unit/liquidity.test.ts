import { estimateFill, priceLimitTicks } from "@rivorn/risk-core";
import { describe, expect, it } from "vitest";

const sol = (signedLots: bigint) => ({
  symbol: "SOL",
  signedBaseLots: signedLots.toString(),
  markPriceTicks: "5908",
  tickSize: "100",
  baseLotDecimals: 2,
  takerFeeMicro: 350,
});

const book = {
  symbol: "SOL",
  bids: [
    { priceTicks: "5907", baseLots: "1000" },
    { priceTicks: "5905", baseLots: "2000" },
  ],
  asks: [
    { priceTicks: "5909", baseLots: "500" },
    { priceTicks: "5912", baseLots: "500" },
  ],
};

describe("order-book cost estimator", () => {
  it("walks bids for a long reduction and rounds the modeled price against the trader", () => {
    const fill = estimateFill(sol(5_000n), book, 1_500n, 100);
    expect(fill.ok).toBe(true);
    if (!fill.ok) return;
    expect(fill.side).toBe("SELL");
    expect(fill.quoteAtoms).toBe(1_000n * 5_907n * 100n + 500n * 5_905n * 100n);
    expect(fill.expectedFillPriceTicks).toBe(5_906n);
    expect(fill.worstLevelPriceTicks).toBe(5_905n);
    expect(fill.feeAtoms).toBe(310_083n);
    expect(fill.costAtoms).toBe(1_500n * 5_908n * 100n - fill.quoteAtoms + fill.feeAtoms);
  });

  it("walks asks for a short reduction and rounds the modeled price up", () => {
    const fill = estimateFill(sol(-800n), book, 700n, 100);
    expect(fill.ok && fill.side).toBe("BUY");
    if (!fill.ok) return;
    expect(fill.expectedFillPriceTicks).toBe(5_910n);
    expect(fill.worstLevelPriceTicks).toBe(5_912n);
  });

  it("rejects sizes the visible book cannot absorb", () => {
    expect(estimateFill(sol(-5_000n), book, 1_200n, 100)).toEqual({ ok: false, reason: "INSUFFICIENT_LIQUIDITY" });
  });

  it("rejects fills that would breach the slippage bound", () => {
    expect(estimateFill(sol(5_000n), book, 2_500n, 2)).toEqual({ ok: false, reason: "SLIPPAGE_LIMIT" });
  });

  it("rounds price limits so they are never weaker than the slippage bound", () => {
    expect(priceLimitTicks("SELL", 5_908n, 100)).toBe(5_849n);
    expect(priceLimitTicks("BUY", 5_908n, 100)).toBe(5_967n);
    expect(priceLimitTicks("SELL", 101n, 50)).toBe(101n);
  });
});
