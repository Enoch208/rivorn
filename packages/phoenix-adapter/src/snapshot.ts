import type { Book, Position } from "@rivorn/risk-core";
import { canonicalHash, toBig } from "@rivorn/shared";
import { type Snapshot, type SnapshotBody, SnapshotBodySchema, SnapshotSchema } from "./schemas";

export const sealSnapshot = (body: SnapshotBody): Snapshot => {
  const parsed = SnapshotBodySchema.parse(body);
  return SnapshotSchema.parse({ ...parsed, snapshotHash: canonicalHash(parsed) });
};

export const verifySnapshot = (candidate: unknown): Snapshot => {
  const snapshot = SnapshotSchema.parse(candidate);
  const { snapshotHash, ...body } = snapshot;
  const recomputed = canonicalHash(SnapshotBodySchema.parse(body));
  if (recomputed !== snapshotHash) {
    throw new Error(`snapshot hash mismatch: claimed ${snapshotHash}, recomputed ${recomputed}`);
  }
  return snapshot;
};

export const marketParamsFor = (snapshot: Snapshot, symbol: string) => {
  const params = snapshot.marketParams.find((market) => market.symbol === symbol);
  if (!params) {
    throw new Error(`snapshot has no market params for ${symbol}`);
  }
  return params;
};

export const positionsOf = (snapshot: Snapshot): Position[] =>
  snapshot.marginInputs.markets
    .filter((market) => market.position && toBig(market.position.basePositionLots) !== 0n)
    .map((market) => {
      const params = marketParamsFor(snapshot, market.symbol);
      const fee = snapshot.takerFeeMicroBySymbol[market.symbol];
      if (fee === undefined) {
        throw new Error(`snapshot has no taker fee for ${market.symbol}`);
      }
      return {
        symbol: market.symbol,
        signedBaseLots: market.position?.basePositionLots ?? "0",
        markPriceTicks: params.markPriceTicks,
        tickSize: params.tickSize,
        baseLotDecimals: params.baseLotDecimals,
        takerFeeMicro: fee,
      };
    });

export const booksOf = (snapshot: Snapshot): Book[] => snapshot.books.map((book) => ({ ...book }));
