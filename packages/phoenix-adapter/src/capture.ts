import { baseUnitsToBaseLotsWithMarketParams, priceUsdToTicksWithMarketParams } from "@ellipsis-labs/rise";
import type { Book } from "@rivorn/risk-core";
import { z } from "zod";
import type { SnapshotMarketParams } from "./schemas";

const Num = z.number().finite();

export const MarketConfigSchema = z.object({
  symbol: z.string(),
  assetId: z.number().int(),
  marketStatus: z.string(),
  tickSize: z.number().int().positive(),
  baseLotsDecimals: z.number().int().min(0),
  takerFee: Num,
  makerFee: Num,
  leverageTiers: z.array(z.object({ maxLeverage: Num, maxSizeBaseLots: Num, limitOrderRiskFactorBps: Num })).length(4),
  riskFactors: z.object({
    maintenanceBps: Num,
    backstopBps: Num,
    highRiskBps: Num,
    upnlBps: Num,
    upnlForWithdrawalsBps: Num,
    cancelOrderBps: Num,
  }),
  openInterestCapBaseLots: z.string(),
  maxLiquidationSizeBaseLots: z.string(),
  isolatedOnly: z.boolean(),
});
export type MarketConfig = z.infer<typeof MarketConfigSchema>;

export const BookLevelsSchema = z.object({
  slot: z.number().int(),
  bids: z.array(z.tuple([Num, Num])),
  asks: z.array(z.tuple([Num, Num])),
});

export const CapturedMarketSchema = z.object({
  config: MarketConfigSchema,
  markPriceUsd: Num.positive(),
  statsTimestampMs: z.number().int(),
  book: BookLevelsSchema,
});
export type CapturedMarket = z.infer<typeof CapturedMarketSchema>;

export const CaptureSchema = z.object({
  schemaVersion: z.literal(1),
  source: z.string(),
  capturedAt: z.string(),
  markets: z.array(CapturedMarketSchema),
});
export type Capture = z.infer<typeof CaptureSchema>;

const scaleOf = (config: MarketConfig) => ({ tickSize: config.tickSize, baseLotsDecimals: config.baseLotsDecimals });

export const feeMicro = (fee: number): number => Math.round(fee * 1_000_000);

export const markTicks = (market: CapturedMarket): bigint =>
  BigInt(priceUsdToTicksWithMarketParams(market.markPriceUsd.toString(), scaleOf(market.config), "nearest"));

export const marketParamsFromConfig = (config: MarketConfig, markPriceTicks: bigint): SnapshotMarketParams => ({
  symbol: config.symbol,
  assetId: config.assetId,
  markPriceTicks: markPriceTicks.toString(),
  tickSize: config.tickSize.toString(),
  baseLotDecimals: config.baseLotsDecimals,
  leverageTiers: config.leverageTiers.map((tier) => ({
    upperBoundSize: String(tier.maxSizeBaseLots),
    maxLeverage: String(tier.maxLeverage),
    limitOrderRiskFactorBps: String(tier.limitOrderRiskFactorBps),
  })),
  riskFactors: {
    maintenanceMarginFactorBps: String(config.riskFactors.maintenanceBps),
    backstopMarginFactorBps: String(config.riskFactors.backstopBps),
    highRiskMarginFactorBps: String(config.riskFactors.highRiskBps),
  },
  cancelOrderRiskFactorBps: String(config.riskFactors.cancelOrderBps),
  upnlRiskFactor: String(config.riskFactors.upnlBps),
  upnlRiskFactorForWithdrawals: String(config.riskFactors.upnlForWithdrawalsBps),
  isolatedOnly: config.isolatedOnly,
});

export const convertLevel = (config: MarketConfig, side: "bid" | "ask", [price, size]: [number, number]) => ({
  priceTicks: BigInt(priceUsdToTicksWithMarketParams(price.toString(), scaleOf(config), side === "bid" ? "floor" : "ceil")).toString(),
  baseLots: BigInt(baseUnitsToBaseLotsWithMarketParams(size.toString(), scaleOf(config))).toString(),
});

export const bookFromLevels = (config: MarketConfig, levels: z.infer<typeof BookLevelsSchema>, depth: number): Book => ({
  symbol: config.symbol,
  bids: levels.bids.slice(0, depth).map((level) => convertLevel(config, "bid", level)).filter((level) => level.baseLots !== "0"),
  asks: levels.asks.slice(0, depth).map((level) => convertLevel(config, "ask", level)).filter((level) => level.baseLots !== "0"),
});
