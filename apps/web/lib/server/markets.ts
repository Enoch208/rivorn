import { captureMarkets } from "@rivorn/phoenix-adapter";
import type { MarketsResponse } from "../contracts";
import { MarketsResponseSchema } from "../contracts";
import { ApiFailure } from "./respond";

export const LIVE_SYMBOLS = ["SOL", "BTC", "ETH"] as const;
const TIMEOUT_MS = 8_000;

const withTimeout = async <T>(work: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiFailure(504, "PHOENIX_API_TIMEOUT", `Phoenix API did not answer within ${TIMEOUT_MS / 1000} s`)), TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, expiry]);
  } finally {
    clearTimeout(timer);
  }
};

export const liveMarkets = async (): Promise<MarketsResponse> => {
  const capture = await withTimeout(captureMarkets(LIVE_SYMBOLS)).catch((error: unknown) => {
    if (error instanceof ApiFailure) throw error;
    throw new ApiFailure(502, "PHOENIX_API_UNAVAILABLE", error instanceof Error ? error.message : "Phoenix API request failed");
  });
  return MarketsResponseSchema.parse({
    sourceLabel: capture.source,
    observedAtMs: Date.parse(capture.capturedAt),
    rows: capture.markets.map((market) => ({
      symbol: market.config.symbol,
      markPriceUsd: String(market.markPriceUsd),
      bestBidUsd: market.book.bids[0] ? String(market.book.bids[0][0]) : null,
      bestAskUsd: market.book.asks[0] ? String(market.book.asks[0][0]) : null,
      statsTimestampMs: market.statsTimestampMs,
      bookSlot: market.book.slot,
    })),
  });
};
