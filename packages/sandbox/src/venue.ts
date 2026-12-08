import type { LocalnetMetadata, SdkLocalnetContext } from "@ellipsis-labs/rise/litesvm";
import { type Venue, VenueSchema } from "@rivorn/phoenix-adapter";

export const venueFromContext = (ctx: SdkLocalnetContext, metadata: LocalnetMetadata): Venue =>
  VenueSchema.parse({
    programId: metadata.keys.programId,
    logAuthority: ctx.fixture.addresses.logAuthority,
    globalConfig: metadata.keys.globalConfig,
    perpAssetMap: metadata.keys.perpAssetMap,
    globalTraderIndex: [...metadata.keys.globalTraderIndex],
    activeTraderBuffer: [...metadata.keys.activeTraderBuffer],
    markets: Object.fromEntries(
      [...metadata.markets.values()].map((market) => [market.symbol, { orderbook: market.marketPubkey, splineCollection: market.splinePubkey }]),
    ),
  });
