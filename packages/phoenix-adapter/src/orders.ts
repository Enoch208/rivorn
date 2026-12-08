import {
  type ActiveTraderBufferAddressArray,
  type Authority,
  type GlobalConfigurationAddress,
  type GlobalTraderIndexAddressArray,
  type LogAuthorityAddress,
  type MarketAddress,
  type PerpAssetMapAddress,
  type PhoenixProgramAddress,
  type PlaceMarketOrderIx,
  type SplineCollectionAddress,
  type TraderAddress,
  OrderFlags,
  SelfTradeBehavior,
  Side,
  baseLots,
  buildPlaceMarketOrderIx,
  quoteLots,
  ticks,
} from "@ellipsis-labs/rise";
import { address } from "@solana/kit";
import type { Reduction } from "@rivorn/risk-core";
import { z } from "zod";

export const VenueSchema = z.object({
  programId: z.string(),
  logAuthority: z.string(),
  globalConfig: z.string(),
  perpAssetMap: z.string(),
  globalTraderIndex: z.array(z.string()).min(1),
  activeTraderBuffer: z.array(z.string()).min(1),
  markets: z.record(z.string(), z.object({ orderbook: z.string(), splineCollection: z.string() })),
});
export type Venue = z.infer<typeof VenueSchema>;

export interface TraderRef {
  readonly authority: string;
  readonly traderAccount: string;
}

export const sdkSide = (side: Reduction["side"]): Side => (side === "SELL" ? Side.Ask : Side.Bid);

export const orderAccounts = (venue: Venue, trader: TraderRef, symbol: string) => {
  const market = venue.markets[symbol];
  if (!market) {
    throw new Error(`venue has no market ${symbol}`);
  }
  return {
    programAddress: address(venue.programId) as PhoenixProgramAddress,
    logAuthorityAddress: address(venue.logAuthority) as LogAuthorityAddress,
    globalConfigurationAddress: address(venue.globalConfig) as GlobalConfigurationAddress,
    trader: address(trader.authority) as Authority,
    traderAccount: address(trader.traderAccount) as TraderAddress,
    perpAssetMap: address(venue.perpAssetMap) as PerpAssetMapAddress,
    orderbook: address(market.orderbook) as MarketAddress,
    splineCollection: address(market.splineCollection) as SplineCollectionAddress,
    globalTraderIndex: venue.globalTraderIndex.map((item) => address(item)) as unknown as GlobalTraderIndexAddressArray,
    activeTraderBuffer: venue.activeTraderBuffer.map((item) => address(item)) as unknown as ActiveTraderBufferAddressArray,
  };
};

export const buildReduceOnlyOrder = (venue: Venue, trader: TraderRef, reduction: Reduction, clientOrderId: bigint): PlaceMarketOrderIx => {
  if (reduction.reduceOnly !== true) {
    throw new Error("only reduce-only reductions can be compiled");
  }
  return buildPlaceMarketOrderIx({
    ...orderAccounts(venue, trader, reduction.symbol),
    orderPacket: {
      side: sdkSide(reduction.side),
      priceInTicks: ticks(reduction.priceLimitTicks),
      numBaseLots: baseLots(reduction.baseLots),
      numQuoteLots: null,
      minBaseLotsToFill: baseLots(reduction.minimumFillLots),
      minQuoteLotsToFill: quoteLots(0n),
      selfTradeBehavior: SelfTradeBehavior.Abort,
      matchLimit: null,
      clientOrderId,
      lastValidSlot: null,
      orderFlags: OrderFlags.ReduceOnly,
      cancelExisting: false,
    },
  });
};
