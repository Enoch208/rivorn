import {
  type Authority,
  type SubaccountMarginInputs,
  type TraderStateSnapshotResponse,
  type TraderStateSubaccountSnapshot,
  PhoenixHttpError,
  buildSubaccountMarginInputsFromSnapshot,
  createPhoenixClient,
  getPhoenixTraderAddress,
} from "@ellipsis-labs/rise";
import { address, isAddress } from "@solana/kit";
import { type Capture, bookFromLevels, feeMicro, marketParamsFromConfig, markTicks } from "./capture";
import { PHOENIX_API_URL, captureMarkets } from "./live";
import { MarginInputsSchema, SDK_VERSION, type Snapshot } from "./schemas";
import { sealSnapshot } from "./snapshot";

export const LIVE_SOURCE_LABEL = "Phoenix mainnet API (read-only)";
export const LIVE_BOOK_DEPTH = 24;
export const LIVE_TRADER_PDA_INDEX = 0;
export const CROSS_MARGIN_SUBACCOUNT_INDEX = 0;

export type LiveAccountErrorCode = "INVALID_AUTHORITY" | "ACCOUNT_NOT_FOUND" | "NO_CROSS_MARGIN_SUBACCOUNT" | "UPSTREAM_ERROR";

export class LiveAccountError extends Error {
  readonly code: LiveAccountErrorCode;

  constructor(code: LiveAccountErrorCode, message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "LiveAccountError";
    this.code = code;
  }
}

export interface LiveAccountOptions {
  readonly apiUrl?: string;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const upstream = async <T>(step: string, run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    if (error instanceof LiveAccountError) {
      throw error;
    }
    throw new LiveAccountError("UPSTREAM_ERROR", `${step} failed: ${messageOf(error)}`, error);
  }
};

const fetchTraderState = async (authority: string, apiUrl: string): Promise<TraderStateSnapshotResponse> => {
  const client = createPhoenixClient({ apiUrl });
  try {
    return await client.api.traders().getTraderStateSnapshot(authority, { traderPdaIndex: LIVE_TRADER_PDA_INDEX });
  } catch (error) {
    if (error instanceof PhoenixHttpError && error.status === 404) {
      throw new LiveAccountError("ACCOUNT_NOT_FOUND", `No Phoenix trader account exists for ${authority}.`, error);
    }
    throw new LiveAccountError("UPSTREAM_ERROR", `Phoenix trader state request failed: ${messageOf(error)}`, error);
  } finally {
    client.dispose();
  }
};

const crossMarginSubaccount = (authority: string, response: TraderStateSnapshotResponse): TraderStateSubaccountSnapshot => {
  if (response.authority !== authority || response.traderPdaIndex !== LIVE_TRADER_PDA_INDEX) {
    throw new LiveAccountError(
      "UPSTREAM_ERROR",
      `Phoenix answered for ${response.authority} trader PDA ${response.traderPdaIndex}, not ${authority} trader PDA ${LIVE_TRADER_PDA_INDEX}.`,
    );
  }
  const { subaccounts } = response.snapshot;
  if (subaccounts.length === 0) {
    throw new LiveAccountError(
      "ACCOUNT_NOT_FOUND",
      `No Phoenix trader account exists for ${authority} (trader PDA ${LIVE_TRADER_PDA_INDEX} is ${response.snapshot.capabilities.state} at slot ${response.slot}).`,
    );
  }
  const cross = subaccounts.find((subaccount) => subaccount.subaccountIndex === CROSS_MARGIN_SUBACCOUNT_INDEX);
  if (!cross) {
    const indices = subaccounts.map((subaccount) => subaccount.subaccountIndex).join(", ");
    throw new LiveAccountError(
      "NO_CROSS_MARGIN_SUBACCOUNT",
      `${authority} has Phoenix subaccounts ${indices} but no cross-margin subaccount ${CROSS_MARGIN_SUBACCOUNT_INDEX}.`,
    );
  }
  return cross;
};

const withoutClearedLock = ({ lockedDeposit, ...rest }: SubaccountMarginInputs): SubaccountMarginInputs =>
  lockedDeposit && (BigInt(lockedDeposit.lockedQuoteLots) !== 0n || BigInt(lockedDeposit.consumedQuoteLots) !== 0n)
    ? { ...rest, lockedDeposit }
    : rest;

const marginInputsOf = (subaccount: TraderStateSubaccountSnapshot): SubaccountMarginInputs => {
  const inputs = withoutClearedLock(buildSubaccountMarginInputsFromSnapshot(subaccount));
  return { ...inputs, markets: [...inputs.markets].sort((left, right) => (left.symbol < right.symbol ? -1 : 1)) };
};

const feeMultiplierTenths = (multiplier: number): bigint => {
  const tenths = Math.round(multiplier * 10);
  if (!Number.isFinite(multiplier) || tenths < 0 || Math.abs(multiplier * 10 - tenths) > 1e-9) {
    throw new LiveAccountError("UPSTREAM_ERROR", `Phoenix reported an unexpected taker fee override multiplier ${multiplier}.`);
  }
  return BigInt(tenths);
};

const traderTakerFeeMicro = (marketTakerFee: number, tenths: bigint): number =>
  Number((BigInt(feeMicro(marketTakerFee)) * tenths + 9n) / 10n);

const oldestStatsMs = (capture: Capture, fallbackMs: number): number =>
  capture.markets.length === 0 ? fallbackMs : Math.min(...capture.markets.map((market) => market.statsTimestampMs));

const detailOf = (apiUrl: string, response: TraderStateSnapshotResponse, symbols: readonly string[]): string => {
  const markets = symbols.length === 0 ? "no markets with positions or orders" : `${symbols.length} market(s) ${symbols.join(", ")}`;
  return [
    `${apiUrl}/v1/trader/state/${response.authority}?traderPdaIndex=${response.traderPdaIndex} at slot ${response.slot}`,
    `${markets}: market config, latest market stats mark price, top ${LIVE_BOOK_DEPTH} order book levels`,
    `taker fee = market taker fee x trader override multiplier ${response.snapshot.takerFeeOverrideMultiplier}`,
  ].join("; ");
};

const buildLiveSnapshot = async (authority: string, apiUrl: string, response: TraderStateSnapshotResponse, observedAtMs: number): Promise<Snapshot> => {
  const marginInputs = MarginInputsSchema.parse(marginInputsOf(crossMarginSubaccount(authority, response)));
  const symbols = marginInputs.markets.map((market) => market.symbol);
  const tenths = feeMultiplierTenths(response.snapshot.takerFeeOverrideMultiplier);
  const capture = await captureMarkets(symbols, apiUrl);
  const traderAccount = await getPhoenixTraderAddress(address(authority) as Authority, LIVE_TRADER_PDA_INDEX, CROSS_MARGIN_SUBACCOUNT_INDEX);
  return sealSnapshot({
    schemaVersion: 1,
    protocol: "phoenix",
    environment: "LIVE_READ_ONLY",
    source: {
      label: LIVE_SOURCE_LABEL,
      detail: detailOf(apiUrl, response, symbols),
      slot: Number.isSafeInteger(response.slot) ? response.slot : null,
      observedAtMs,
      marketDataTimestampMs: oldestStatsMs(capture, observedAtMs),
      sdkVersion: SDK_VERSION,
    },
    account: {
      authority,
      traderPdaIndex: LIVE_TRADER_PDA_INDEX,
      subaccountIndex: CROSS_MARGIN_SUBACCOUNT_INDEX,
      traderAccount,
    },
    marginInputs,
    marketParams: capture.markets.map((market) => marketParamsFromConfig(market.config, markTicks(market))),
    books: capture.markets.map((market) => bookFromLevels(market.config, market.book, LIVE_BOOK_DEPTH)),
    takerFeeMicroBySymbol: Object.fromEntries(
      capture.markets.map((market) => [market.config.symbol, traderTakerFeeMicro(market.config.takerFee, tenths)]),
    ),
  });
};

export const inspectLiveAccount = async (authority: string, options: LiveAccountOptions = {}): Promise<Snapshot> => {
  if (!isAddress(authority)) {
    throw new LiveAccountError("INVALID_AUTHORITY", `${JSON.stringify(authority)} is not a base58 Solana address.`);
  }
  const apiUrl = options.apiUrl ?? PHOENIX_API_URL;
  const response = await fetchTraderState(authority, apiUrl);
  const observedAtMs = Date.now();
  return upstream("Building the live Phoenix snapshot", () => buildLiveSnapshot(authority, apiUrl, response, observedAtMs));
};
