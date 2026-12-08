import { Side } from "@ellipsis-labs/rise";
import type { Reduction } from "@rivorn/risk-core";
import { toBig } from "@rivorn/shared";
import { type FixtureExchange, capturedMarket, mirrorLevels, placeLevels } from "./exchange";

const insideLimit = (reduction: Reduction, side: Side, priceTicks: bigint): boolean => {
  const limit = toBig(reduction.priceLimitTicks);
  return reduction.side === "SELL" ? side === Side.Bid && priceTicks >= limit : side === Side.Ask && priceTicks <= limit;
};

export const pullLiquidityInsideLimit = async (exchange: FixtureExchange, reduction: Reduction): Promise<string> => {
  const { ctx, maker } = exchange;
  const levels = mirrorLevels(capturedMarket(exchange.capture, reduction.symbol));
  const kept = levels.filter((level) => !insideLimit(reduction, level.side, level.priceTicks));
  const removed = levels.length - kept.length;
  const cancel = await ctx.cancelAll(maker, reduction.symbol);
  await ctx.trySend([cancel], maker);
  await placeLevels(ctx, maker, reduction.symbol, kept);
  const side = reduction.side === "SELL" ? "bid" : "ask";
  return `Adverse move simulated on ${reduction.symbol}: ${removed} resting ${side} levels inside the ${reduction.priceLimitTicks}-tick price limit were cancelled before sending.`;
};
