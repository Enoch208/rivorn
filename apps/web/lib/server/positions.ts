import { type Snapshot, currentMargin, marketParamsFor } from "@rivorn/phoenix-adapter";
import { absBig, formatBaseLots, formatPrice, toBig } from "@rivorn/shared";
import type { CurrentMargin, PositionView } from "../contracts";

const scaleOf = (snapshot: Snapshot, symbol: string) => {
  const params = marketParamsFor(snapshot, symbol);
  return { tickSize: toBig(params.tickSize), baseLotDecimals: params.baseLotDecimals, markPriceTicks: toBig(params.markPriceTicks) };
};

export const positionViews = (snapshot: Snapshot): PositionView[] => {
  const open = snapshot.marginInputs.markets.filter((market) => market.position && toBig(market.position.basePositionLots) !== 0n);
  const rows = open.map((market) => {
    const scale = scaleOf(snapshot, market.symbol);
    const lots = toBig(market.position?.basePositionLots ?? "0");
    const virtualQuote = toBig(market.position?.virtualQuotePositionLots ?? "0");
    const entryTicks = toBig(market.position?.entryPriceTicks ?? "0");
    const notional = absBig(lots) * scale.markPriceTicks * scale.tickSize;
    const unrealized = lots * scale.markPriceTicks * scale.tickSize + virtualQuote;
    return { market, scale, lots, entryTicks, notional, unrealized };
  });
  const gross = rows.reduce((total, row) => total + row.notional, 0n);
  return rows.map(({ market, scale, lots, entryTicks, notional, unrealized }) => ({
    symbol: market.symbol,
    side: lots > 0n ? "LONG" : "SHORT",
    baseLots: lots.toString(),
    sizeUnits: formatBaseLots(absBig(lots), scale),
    markPriceTicks: scale.markPriceTicks.toString(),
    markPriceUsd: formatPrice(scale.markPriceTicks, scale),
    entryPriceUsd: entryTicks > 0n ? formatPrice(entryTicks, scale) : null,
    notionalAtoms: notional.toString(),
    unrealizedPnlAtoms: unrealized.toString(),
    shareOfGrossBps: gross === 0n ? 0 : Number((notional * 10_000n) / gross),
  }));
};

export const currentMarginView = (snapshot: Snapshot): CurrentMargin => {
  const margin = currentMargin(snapshot).margin;
  const gross = positionViews(snapshot).reduce((total, row) => total + toBig(row.notionalAtoms), 0n);
  return {
    collateralAtoms: snapshot.marginInputs.collateralBalanceQuoteLots,
    effectiveCollateralAtoms: String(margin.effectiveCollateralQuoteLots),
    maintenanceMarginAtoms: String(margin.maintenanceMarginQuoteLots),
    maintenanceSurplusAtoms: (toBig(String(margin.effectiveCollateralQuoteLots)) - toBig(String(margin.maintenanceMarginQuoteLots))).toString(),
    riskTier: margin.riskTier,
    grossNotionalAtoms: gross.toString(),
  };
};
