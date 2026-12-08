import { createPhoenixClient } from "@ellipsis-labs/rise";
import { type Capture, type CapturedMarket, CaptureSchema, MarketConfigSchema } from "./capture";

export const PHOENIX_API_URL = "https://perp-api.phoenix.trade";

export const captureMarkets = async (symbols: readonly string[], apiUrl = PHOENIX_API_URL): Promise<Capture> => {
  const client = createPhoenixClient({ apiUrl });
  try {
    const markets: CapturedMarket[] = [];
    for (const symbol of symbols) {
      const [config, stats, book] = await Promise.all([
        client.api.markets().getMarket(symbol),
        client.api.markets().getLatestMarketStats(symbol),
        client.api.orderbook().getOrderbook(symbol),
      ]);
      markets.push({
        config: MarketConfigSchema.parse(config),
        markPriceUsd: stats.mark_price,
        statsTimestampMs: Number(stats.timestamp_ms),
        book: { slot: book.slot, bids: book.bids, asks: book.asks },
      });
    }
    return CaptureSchema.parse({ schemaVersion: 1, source: `${apiUrl} (Phoenix mainnet, read-only)`, capturedAt: new Date().toISOString(), markets });
  } finally {
    client.dispose();
  }
};
