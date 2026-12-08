import { type MarketConfig, createMarketConfigBuilder } from "@ellipsis-labs/rise";
import type { FixturePrice } from "@ellipsis-labs/rise/litesvm";
import { type CapturedMarket, feeMicro } from "@rivorn/phoenix-adapter";

const THOUSANDTHS_PATTERN = /^(\d+)(?:\.(\d{1,3}))?$/;

export const fixturePriceOf = (priceUsd: number): FixturePrice => {
  const match = THOUSANDTHS_PATTERN.exec(priceUsd.toString());
  if (!match?.[1]) {
    throw new Error(`price ${priceUsd} is not representable in thousandths of a USD`);
  }
  const fraction = (match[2] ?? "").padEnd(3, "0");
  return { value: BigInt(`${match[1]}${fraction}`), expo: 3 };
};

const tiersOf = (market: CapturedMarket): MarketConfig["leverageTiers"] => {
  const [first, second, third, fourth] = market.config.leverageTiers.map((tier) => ({
    upperBoundSize: BigInt(tier.maxSizeBaseLots),
    maxLeverage: BigInt(tier.maxLeverage),
    limitOrderRiskFactor: BigInt(tier.limitOrderRiskFactorBps),
  }));
  if (!first || !second || !third || !fourth) {
    throw new Error(`${market.config.symbol} must have exactly four leverage tiers`);
  }
  return [first, second, third, fourth];
};

export const mirroredMarketConfig = (market: CapturedMarket): MarketConfig => {
  const { config } = market;
  return createMarketConfigBuilder()
    .symbol(config.symbol)
    .tickSizeInQuoteLotsPerBaseLot(BigInt(config.tickSize))
    .baseLotDecimals(config.baseLotsDecimals)
    .fees({ takerFeeMicro: feeMicro(config.takerFee), makerFeeMicro: feeMicro(config.makerFee) })
    .leverageTiers(tiersOf(market))
    .isolatedOnly(config.isolatedOnly)
    .riskFactors({
      maintenanceBps: config.riskFactors.maintenanceBps,
      backstopBps: config.riskFactors.backstopBps,
      highRiskBps: config.riskFactors.highRiskBps,
    })
    .cancelOrderRiskFactor(config.riskFactors.cancelOrderBps)
    .maxLiquidationSize(BigInt(config.maxLiquidationSizeBaseLots))
    .openInterestCap(BigInt(config.openInterestCapBaseLots))
    .upnlRiskFactor(BigInt(config.riskFactors.upnlBps))
    .upnlRiskFactorForWithdrawals(BigInt(config.riskFactors.upnlForWithdrawalsBps))
    .build();
};
