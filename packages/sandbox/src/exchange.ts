import { OrderFlags, Side, baseLots, buildPlacePostOnlyOrderIx, ticks } from "@ellipsis-labs/rise";
import { type FixtureActor, SdkLocalnetContext, orderSizeBaseLots } from "@ellipsis-labs/rise/litesvm";
import { type Capture, type CapturedMarket, type Venue, convertLevel, orderAccounts } from "@rivorn/phoenix-adapter";
import { toBig } from "@rivorn/shared";
import { fixturePriceOf, mirroredMarketConfig } from "./market-config";
import type { DemoPosition, RecoveryLab } from "./portfolio";
import type { VerifiedPrograms } from "./programs";
import { venueFromContext } from "./venue";

export const TRADER_ACTOR = "rivorn-trader";
export const BOOK_ACTOR = "book-mirror";
export const MIRROR_DEPTH = 24;
const BOOK_COLLATERAL_ATOMS = 50_000_000_000_000n;
const ORDERS_PER_TRANSACTION = 8;

export interface FixtureExchange {
  readonly ctx: SdkLocalnetContext;
  readonly trader: FixtureActor;
  readonly maker: FixtureActor;
  readonly capture: Capture;
  readonly lab: RecoveryLab;
  readonly programs: VerifiedPrograms;
}

export const capturedMarket = (capture: Capture, symbol: string): CapturedMarket => {
  const market = capture.markets.find((candidate) => candidate.config.symbol === symbol);
  if (!market) {
    throw new Error(`capture has no market ${symbol}`);
  }
  return market;
};

const openPosition = async (ctx: SdkLocalnetContext, trader: FixtureActor, maker: FixtureActor, capture: Capture, position: DemoPosition) => {
  const mark = capturedMarket(capture, position.symbol).markPriceUsd;
  const lots = toBig(position.baseLots);
  const takerSide = position.side === "LONG" ? Side.Bid : Side.Ask;
  const makerSide = position.side === "LONG" ? Side.Ask : Side.Bid;
  const quote = await ctx.limitOrderWith(maker, position.symbol, makerSide, orderSizeBaseLots(lots), mark, { postOnly: false });
  await ctx.trySend([quote], maker);
  const order = await ctx.marketOrderWith(trader, position.symbol, takerSide, orderSizeBaseLots(lots), mark, { minBaseLotsToFill: lots });
  await ctx.trySend([order], trader);
  const opened = await ctx.position(trader, position.symbol);
  const expected = position.side === "LONG" ? lots : -lots;
  if (opened.baseLots !== expected) {
    throw new Error(`opening ${position.symbol} filled ${opened.baseLots} lots, expected ${expected}`);
  }
};

export interface MirrorLevel {
  readonly side: Side;
  readonly priceUsd: number;
  readonly priceTicks: bigint;
  readonly lots: bigint;
}

export const mirrorLevels = (market: CapturedMarket): MirrorLevel[] => {
  const convert = (side: "bid" | "ask") => (level: [number, number]): MirrorLevel => {
    const converted = convertLevel(market.config, side, level);
    return { side: side === "bid" ? Side.Bid : Side.Ask, priceUsd: level[0], priceTicks: toBig(converted.priceTicks), lots: toBig(converted.baseLots) };
  };
  return [
    ...market.book.bids.slice(0, MIRROR_DEPTH).map(convert("bid")),
    ...market.book.asks.slice(0, MIRROR_DEPTH).map(convert("ask")),
  ].filter((level) => level.lots > 0n);
};

const levelOrder = (venue: Venue, maker: FixtureActor, symbol: string, level: MirrorLevel) =>
  buildPlacePostOnlyOrderIx({
    ...orderAccounts(venue, { authority: maker.pubkey, traderAccount: maker.traderAccount }, symbol),
    orderPacket: {
      side: level.side,
      priceInTicks: ticks(level.priceTicks),
      numBaseLots: baseLots(level.lots),
      clientOrderId: 0n,
      slide: false,
      lastValidSlot: null,
      orderFlags: OrderFlags.None,
      cancelExisting: false,
    },
  });

export const placeLevels = async (ctx: SdkLocalnetContext, maker: FixtureActor, symbol: string, levels: readonly MirrorLevel[]) => {
  const venue = venueFromContext(ctx, await ctx.metadata());
  for (let start = 0; start < levels.length; start += ORDERS_PER_TRANSACTION) {
    const batch = levels.slice(start, start + ORDERS_PER_TRANSACTION);
    await ctx.trySend(batch.map((level) => levelOrder(venue, maker, symbol, level)), maker);
  }
};

export const buildFixtureExchange = async (capture: Capture, lab: RecoveryLab, programs: VerifiedPrograms): Promise<FixtureExchange> => {
  const markets = [...capture.markets].sort((left, right) => (left.config.symbol < right.config.symbol ? -1 : 1));
  const builder = SdkLocalnetContext.builder(programs.paths);
  for (const market of markets) {
    builder.marketWithPrice(mirroredMarketConfig(market), fixturePriceOf(market.markPriceUsd));
  }
  const ctx = await builder.build();
  for (const market of markets) {
    await ctx.removeSplineLiquidity(market.config.symbol);
  }
  const maker = await ctx.addActor(BOOK_ACTOR, BOOK_COLLATERAL_ATOMS);
  const trader = await ctx.addActor(TRADER_ACTOR, toBig(lab.collateralAtoms));
  for (const position of lab.positions) {
    await openPosition(ctx, trader, maker, capture, position);
  }
  for (const market of markets) {
    await placeLevels(ctx, maker, market.config.symbol, mirrorLevels(market));
  }
  return { ctx, trader, maker, capture, lab, programs };
};
