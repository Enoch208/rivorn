import { BookSchema } from "@rivorn/risk-core";
import { DecimalString, UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";

export const SDK_VERSION = "@ellipsis-labs/rise@0.14.1";

export const MarketParamsSchema = z.object({
  symbol: z.string(),
  assetId: z.number().int().min(0),
  markPriceTicks: UnsignedDecimalString,
  indexPriceTicks: UnsignedDecimalString.optional(),
  tickSize: UnsignedDecimalString,
  baseLotDecimals: z.number().int().min(0).max(12),
  leverageTiers: z.array(
    z.object({ upperBoundSize: UnsignedDecimalString, maxLeverage: UnsignedDecimalString, limitOrderRiskFactorBps: UnsignedDecimalString }),
  ),
  riskFactors: z.object({
    maintenanceMarginFactorBps: UnsignedDecimalString,
    backstopMarginFactorBps: UnsignedDecimalString,
    highRiskMarginFactorBps: UnsignedDecimalString,
  }),
  cancelOrderRiskFactorBps: UnsignedDecimalString,
  upnlRiskFactor: UnsignedDecimalString,
  upnlRiskFactorForWithdrawals: UnsignedDecimalString,
  isolatedOnly: z.boolean(),
});
export type SnapshotMarketParams = z.infer<typeof MarketParamsSchema>;

export const PositionStateSchema = z.object({
  basePositionLots: DecimalString,
  virtualQuotePositionLots: DecimalString,
  entryPriceTicks: DecimalString,
  unsettledFundingQuoteLots: DecimalString,
  accumulatedFundingQuoteLots: DecimalString,
});

export const LimitOrderSchema = z.object({
  orderSequenceNumber: z.string(),
  side: z.enum(["bid", "ask"]),
  priceTicks: UnsignedDecimalString,
  sizeRemainingLots: UnsignedDecimalString,
  initialSizeLots: UnsignedDecimalString,
  reduceOnly: z.boolean(),
});

export const MarginInputsSchema = z.object({
  subaccountIndex: z.number().int().min(0),
  collateralBalanceQuoteLots: DecimalString,
  lockedDeposit: z.unknown().optional(),
  markets: z.array(
    z.object({
      symbol: z.string(),
      position: PositionStateSchema.optional(),
      limitOrders: z.array(LimitOrderSchema).optional(),
      limitOrderMargin: z.unknown().optional(),
    }),
  ),
  spotCollaterals: z.array(z.unknown()).optional(),
  spotCollateralBalances: z.record(z.string(), z.string()).optional(),
  nativeSolCollateralLamports: z.string().optional(),
});
export type SnapshotMarginInputs = z.infer<typeof MarginInputsSchema>;

export const EnvironmentSchema = z.enum(["LIVE_READ_ONLY", "FIXTURE_REPLAY", "LOCAL_PHOENIX_VM"]);
export type Environment = z.infer<typeof EnvironmentSchema>;

export const SnapshotBodySchema = z.object({
  schemaVersion: z.literal(1),
  protocol: z.literal("phoenix"),
  environment: EnvironmentSchema,
  source: z.object({
    label: z.string(),
    detail: z.string(),
    slot: z.number().int().nullable(),
    observedAtMs: z.number().int(),
    marketDataTimestampMs: z.number().int(),
    sdkVersion: z.string(),
  }),
  account: z.object({
    authority: z.string(),
    traderPdaIndex: z.number().int().min(0),
    subaccountIndex: z.number().int().min(0),
    traderAccount: z.string(),
  }),
  marginInputs: MarginInputsSchema,
  marketParams: z.array(MarketParamsSchema),
  books: z.array(BookSchema),
  takerFeeMicroBySymbol: z.record(z.string(), z.number().int().min(0)),
});
export type SnapshotBody = z.infer<typeof SnapshotBodySchema>;

export const SnapshotSchema = SnapshotBodySchema.extend({ snapshotHash: z.string().regex(/^[0-9a-f]{64}$/) });
export type Snapshot = z.infer<typeof SnapshotSchema>;
