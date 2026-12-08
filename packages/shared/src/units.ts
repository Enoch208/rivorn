export interface PriceScale {
  readonly tickSize: bigint;
  readonly baseLotDecimals: number;
}

export const quoteAtomsForLots = (lots: bigint, priceTicks: bigint, scale: PriceScale): bigint =>
  lots * priceTicks * scale.tickSize;

export const lotsPerUnit = (scale: PriceScale): bigint => 10n ** BigInt(scale.baseLotDecimals);

export const priceAtomsPerUnit = (priceTicks: bigint, scale: PriceScale): bigint =>
  priceTicks * scale.tickSize * lotsPerUnit(scale);
