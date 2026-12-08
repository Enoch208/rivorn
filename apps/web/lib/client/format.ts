import type { Snapshot } from "@rivorn/phoenix-adapter";
import { formatBaseLots, formatPrice, formatUsd, toBig } from "@rivorn/shared";

export const usd = (atoms: string, signed = false) => formatUsd(toBig(atoms), { signed });
export const timestamp = (ms: number) => new Date(ms).toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");

export function marketFormat(snapshot: Snapshot, symbol: string) {
  const params = snapshot.marketParams.find(market => market.symbol === symbol);
  const scale = params && { tickSize: toBig(params.tickSize), baseLotDecimals: params.baseLotDecimals };
  return {
    units: (lots: string) => scale ? formatBaseLots(toBig(lots), scale) : `${lots} lots (scale unavailable)`,
    price: (ticks: string) => scale ? formatPrice(toBig(ticks), scale) : `${ticks} ticks (scale unavailable)`,
  };
}

export const displayedPrice = (value: string | null) => value === null ? "Unavailable" : value.startsWith("$") ? value : "$" + value;

const riskTierLabels: Record<string, string> = {
  safe: "Meets initial margin",
  atrisk: "Below initial margin",
  cancellable: "Below cancel-order margin",
  liquidatable: "Below maintenance margin",
  backstopliquidatable: "Below backstop margin",
  highrisk: "Below high-risk margin",
};
export const riskTierLabel = (tier: string) => riskTierLabels[tier.toLowerCase()] ?? tier;
