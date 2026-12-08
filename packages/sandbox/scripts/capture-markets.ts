import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { captureMarkets } from "@rivorn/phoenix-adapter";

const OUT = resolve(import.meta.dirname, "../../../fixtures/phoenix-mainnet-markets.json");
const DEPTH = 24;

const capture = await captureMarkets(["SOL", "BTC", "ETH"]);
const trimmed = {
  ...capture,
  markets: capture.markets.map((market) => ({
    ...market,
    book: { ...market.book, bids: market.book.bids.slice(0, DEPTH), asks: market.book.asks.slice(0, DEPTH) },
  })),
};
writeFileSync(OUT, `${JSON.stringify(trimmed, null, 2)}\n`);
process.stdout.write(
  `${trimmed.markets.map((market) => `${market.config.symbol} mark ${market.markPriceUsd} slot ${market.book.slot} best ${market.book.bids[0]?.[0]}/${market.book.asks[0]?.[0]}`).join("\n")}\n`,
);
