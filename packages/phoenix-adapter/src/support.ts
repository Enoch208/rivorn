import { toBig } from "@rivorn/shared";
import type { Snapshot } from "./schemas";

export const MAX_SUPPORTED_POSITIONS = 3;

export const unsupportedReasons = (snapshot: Snapshot): string[] => {
  const inputs = snapshot.marginInputs;
  const reasons: string[] = [];
  if (inputs.subaccountIndex !== 0) reasons.push("ISOLATED_SUBACCOUNT_NOT_SUPPORTED");
  if ((inputs.spotCollaterals ?? []).length > 0) reasons.push("SPOT_COLLATERAL_PRESENT");
  if (Object.values(inputs.spotCollateralBalances ?? {}).some((balance) => toBig(balance) !== 0n)) reasons.push("SPOT_COLLATERAL_PRESENT");
  if (toBig(inputs.nativeSolCollateralLamports ?? "0") !== 0n) reasons.push("NATIVE_SOL_COLLATERAL_PRESENT");
  if (inputs.lockedDeposit !== undefined) reasons.push("LOCKED_DEPOSIT_NOT_MODELED");
  const open = inputs.markets.flatMap((market) => market.limitOrders ?? []);
  if (open.some((order) => !order.reduceOnly)) reasons.push("RISK_INCREASING_OPEN_ORDERS");
  if (inputs.markets.some((market) => market.limitOrderMargin !== undefined && (market.limitOrders ?? []).length === 0)) {
    reasons.push("OPEN_ORDER_STATE_NOT_ITEMIZED");
  }
  const positions = inputs.markets.filter((market) => market.position && toBig(market.position.basePositionLots) !== 0n);
  if (positions.length === 0) reasons.push("NO_OPEN_POSITIONS");
  if (positions.length > MAX_SUPPORTED_POSITIONS) reasons.push("MORE_THAN_THREE_POSITIONS");
  for (const position of positions) {
    const params = snapshot.marketParams.find((market) => market.symbol === position.symbol);
    if (!params) reasons.push(`MISSING_MARKET_PARAMS_${position.symbol}`);
    if (params?.isolatedOnly) reasons.push(`ISOLATED_ONLY_MARKET_${position.symbol}`);
    if (!snapshot.books.some((book) => book.symbol === position.symbol)) reasons.push(`MISSING_ORDER_BOOK_${position.symbol}`);
  }
  return [...new Set(reasons)];
};

export const freshnessIssue = (snapshot: Snapshot, nowMs: number, maxAgeMs: number): string | null => {
  if (snapshot.environment !== "LIVE_READ_ONLY") {
    return null;
  }
  const age = nowMs - snapshot.source.marketDataTimestampMs;
  return age > maxAgeMs ? `MARKET_DATA_OLDER_THAN_${Math.round(maxAgeMs / 1000)}S` : null;
};
