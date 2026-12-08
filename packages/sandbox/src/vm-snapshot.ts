import { type Orderbook, decodeOrderbook } from "@ellipsis-labs/rise";
import type { LocalnetMetadata } from "@ellipsis-labs/rise/litesvm";
import {
  MarginInputsSchema,
  MarketParamsSchema,
  SDK_VERSION,
  type Snapshot,
  type Venue,
  VenueSchema,
  sealSnapshot,
} from "@rivorn/phoenix-adapter";
import type { Book, BookLevel } from "@rivorn/risk-core";
import type { FixtureExchange } from "./exchange";
import { MIRROR_DEPTH } from "./exchange";

export const VM_SOURCE_LABEL = "Phoenix program binaries in LiteSVM (local)";

const marketOf = (metadata: LocalnetMetadata, symbol: string) => {
  const market = metadata.getMarket(symbol);
  if (!market) {
    throw new Error(`VM has no market ${symbol}`);
  }
  return market;
};

const aggregate = (entries: Orderbook["bids"], depth: number): BookLevel[] => {
  const levels = new Map<bigint, bigint>();
  for (const entry of entries) {
    const price = BigInt(entry.orderId.priceInTicks);
    levels.set(price, (levels.get(price) ?? 0n) + BigInt(entry.order.numBaseLotsRemaining));
  }
  return [...levels.entries()].slice(0, depth).map(([price, lots]) => ({ priceTicks: price.toString(), baseLots: lots.toString() }));
};

export const readBook = (exchange: FixtureExchange, metadata: LocalnetMetadata, symbol: string): Book => {
  const orderbook = decodeOrderbook(exchange.ctx.accountData(marketOf(metadata, symbol).marketPubkey));
  const byPriceDesc = [...orderbook.bids].sort((left, right) => (BigInt(right.orderId.priceInTicks) > BigInt(left.orderId.priceInTicks) ? 1 : -1));
  const byPriceAsc = [...orderbook.asks].sort((left, right) => (BigInt(left.orderId.priceInTicks) > BigInt(right.orderId.priceInTicks) ? 1 : -1));
  return { symbol, bids: aggregate(byPriceDesc, MIRROR_DEPTH), asks: aggregate(byPriceAsc, MIRROR_DEPTH) };
};

export const venueOf = (exchange: FixtureExchange, metadata: LocalnetMetadata): Venue =>
  VenueSchema.parse({
    programId: metadata.keys.programId,
    logAuthority: exchange.ctx.fixture.addresses.logAuthority,
    globalConfig: metadata.keys.globalConfig,
    perpAssetMap: metadata.keys.perpAssetMap,
    globalTraderIndex: [...metadata.keys.globalTraderIndex],
    activeTraderBuffer: [...metadata.keys.activeTraderBuffer],
    markets: Object.fromEntries(
      [...metadata.markets.values()].map((market) => [market.symbol, { orderbook: market.marketPubkey, splineCollection: market.splinePubkey }]),
    ),
  });

const symbolsOf = (exchange: FixtureExchange): string[] => exchange.capture.markets.map((market) => market.config.symbol).sort();

export const snapshotFromVm = async (exchange: FixtureExchange): Promise<Snapshot> => {
  const metadata = await exchange.ctx.metadata();
  const portfolio = exchange.ctx.portfolio(exchange.trader, metadata);
  const symbols = symbolsOf(exchange);
  const capturedAtMs = Date.parse(exchange.capture.capturedAt);
  const statsAtMs = Math.max(...exchange.capture.markets.map((market) => market.statsTimestampMs));
  return sealSnapshot({
    schemaVersion: 1,
    protocol: "phoenix",
    environment: "LOCAL_PHOENIX_VM",
    source: {
      label: VM_SOURCE_LABEL,
      detail: `${exchange.lab.label}; market parameters and top ${MIRROR_DEPTH} book levels mirrored from ${exchange.capture.source} at ${exchange.capture.capturedAt}`,
      slot: Number(metadata.slot),
      observedAtMs: capturedAtMs,
      marketDataTimestampMs: statsAtMs,
      sdkVersion: SDK_VERSION,
    },
    account: {
      authority: portfolio.authority,
      traderPdaIndex: portfolio.traderPdaIndex,
      subaccountIndex: portfolio.subaccountIndex,
      traderAccount: exchange.trader.traderAccount,
    },
    marginInputs: MarginInputsSchema.parse(portfolio.inputs),
    marketParams: metadata.marketParamsList().map((params) => MarketParamsSchema.parse(params)),
    books: symbols.map((symbol) => readBook(exchange, metadata, symbol)),
    takerFeeMicroBySymbol: Object.fromEntries(symbols.map((symbol) => [symbol, marketOf(metadata, symbol).takerFeeMicro])),
  });
};
