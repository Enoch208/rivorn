import { type PlaceMarketOrderIx, OrderFlags, getPlaceMarketOrderDecoder } from "@ellipsis-labs/rise";
import { AccountRole } from "@solana/kit";
import type { Reduction } from "@rivorn/risk-core";
import { type TraderRef, type Venue, sdkSide } from "./orders";

export interface InspectionCheck {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
}

const FORBIDDEN_PROGRAMS = new Set([
  "11111111111111111111111111111111",
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
]);

const isSigner = (role: AccountRole): boolean => role === AccountRole.READONLY_SIGNER || role === AccountRole.WRITABLE_SIGNER;

const isWritable = (role: AccountRole): boolean => role === AccountRole.WRITABLE || role === AccountRole.WRITABLE_SIGNER;

const check = (id: string, label: string, passed: boolean, detail: string): InspectionCheck => ({ id, label, passed, detail });

export const inspectReduceOnlyOrder = (ix: PlaceMarketOrderIx, venue: Venue, trader: TraderRef, reduction: Reduction): InspectionCheck[] => {
  const market = venue.markets[reduction.symbol];
  const accounts = ix.accounts.map((meta) => ({ address: String(meta.address), role: meta.role }));
  const signers = accounts.filter((meta) => isSigner(meta.role)).map((meta) => meta.address);
  const writable = new Set(accounts.filter((meta) => isWritable(meta.role)).map((meta) => meta.address));
  const expected = new Set([
    venue.programId,
    venue.logAuthority,
    venue.globalConfig,
    venue.perpAssetMap,
    trader.authority,
    trader.traderAccount,
    ...venue.globalTraderIndex,
    ...venue.activeTraderBuffer,
    ...(market ? [market.orderbook, market.splineCollection] : []),
  ]);
  const unexpected = accounts.filter((meta) => !expected.has(meta.address)).map((meta) => meta.address);
  const packet = getPlaceMarketOrderDecoder().decode(ix.data);
  const decodedMatches =
    packet.side === sdkSide(reduction.side) &&
    String(packet.numBaseLots) === reduction.baseLots &&
    String(packet.minBaseLotsToFill) === reduction.minimumFillLots &&
    packet.priceInTicks !== null &&
    String(packet.priceInTicks) === reduction.priceLimitTicks &&
    packet.numQuoteLots === null &&
    packet.orderFlags === OrderFlags.ReduceOnly;
  return [
    check("program", "Program is the allowlisted Phoenix program", String(ix.programAddress) === venue.programId, String(ix.programAddress)),
    check("signer", "Only the trader authority signs", signers.length === 1 && signers[0] === trader.authority, signers.join(", ")),
    check("trader-account", "Writes the expected trader account", writable.has(trader.traderAccount), trader.traderAccount),
    check("market", `Targets the ${reduction.symbol} orderbook and spline`, market !== undefined && writable.has(market.orderbook) && writable.has(market.splineCollection), market ? market.orderbook : "missing"),
    check("accounts", "No unexpected accounts", unexpected.length === 0, unexpected.length === 0 ? `${accounts.length} accounts, all expected` : unexpected.join(", ")),
    check("transfers", "No system or token program in the instruction", accounts.every((meta) => !FORBIDDEN_PROGRAMS.has(meta.address)), "no lamport or token transfer accounts"),
    check(
      "packet",
      "Decoded order is reduce-only, price-bounded and all-or-none",
      decodedMatches,
      `side ${packet.side === 1 ? "ask" : "bid"}, ${String(packet.numBaseLots)} lots, limit ${String(packet.priceInTicks)} ticks, min fill ${String(packet.minBaseLotsToFill)}, flags ${packet.orderFlags}`,
    ),
  ];
};
