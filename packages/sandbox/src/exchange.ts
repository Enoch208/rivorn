import { Side } from "@ellipsis-labs/rise";
import { type FixtureActor, SdkLocalnetContext, orderSizeBaseLots } from "@ellipsis-labs/rise/litesvm";
import { type Capture, type CapturedMarket, bookFromLevels } from "@rivorn/phoenix-adapter";
import { toBig } from "@rivorn/shared";
import { fixturePriceOf, mirroredMarketConfig } from "./market-config";
import type { DemoPosition, RecoveryLab } from "./portfolio";
import type { VerifiedPrograms } from "./programs";

export const TRADER_ACTOR = "rivorn-trader";
export const BOOK_ACTOR = "book-mirror";
export const MIRROR_DEPTH = 24;
const BOOK_COLLATERAL_ATOMS = 50_000_000_000_000n;
const ORDERS_PER_TRANSACTION = 4;

export interface FixtureExchange {
  readonly ctx: SdkLocalnetContext;
  readonly trader: FixtureActor;
  readonly capture: Capture;
  readonly lab: RecoveryLab;
  readonly programs: VerifiedPrograms;
}

const capturedMarket = (capture: Capture, symbol: string): CapturedMarket => {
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

const mirrorBook = async (ctx: SdkLocalnetContext, maker: FixtureActor, market: CapturedMarket) => {
  const symbol = market.config.symbol;
  const book = bookFromLevels(market.config, market.book, MIRROR_DEPTH);
  const levels = [
    ...book.bids.map((level, index) => ({ side: Side.Bid, lots: toBig(level.baseLots), price: market.book.bids[index]?.[0] })),
    ...book.asks.map((level, index) => ({ side: Side.Ask, lots: toBig(level.baseLots), price: market.book.asks[index]?.[0] })),
  ];
  for (let start = 0; start < levels.length; start += ORDERS_PER_TRANSACTION) {
    const batch = levels.slice(start, start + ORDERS_PER_TRANSACTION);
    const instructions = await Promise.all(
      batch.map((level) => {
        if (level.price === undefined) {
          throw new Error(`${symbol} book level is missing its price`);
        }
        return ctx.limitOrderWith(maker, symbol, level.side, orderSizeBaseLots(level.lots), level.price, { postOnly: false });
      }),
    );
    await ctx.trySend(instructions, maker);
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
    await mirrorBook(ctx, maker, market);
  }
  return { ctx, trader, capture, lab, programs };
};
