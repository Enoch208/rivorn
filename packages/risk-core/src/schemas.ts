import { DecimalString, UnsignedBps, UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";

export const MODEL_VERSION = "rivorn-risk-core/1";

export const Symbol = z.string().regex(/^[A-Za-z0-9]{1,16}$/);

export const ScenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  label: z.string().min(1).max(80),
  shockBpsBySymbol: z.record(Symbol, z.number().int().min(-9_000).max(10_000)),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

export const PolicySchema = z.object({
  minStressBufferAtoms: UnsignedDecimalString,
  maxGrossReductionBps: UnsignedBps,
  maxSlippageBps: z.number().int().min(1).max(2_000),
  maxExecutionCostAtoms: UnsignedDecimalString,
  lockedSymbols: z.array(Symbol).max(16),
});
export type Policy = z.infer<typeof PolicySchema>;

export const PositionSchema = z.object({
  symbol: Symbol,
  signedBaseLots: DecimalString,
  markPriceTicks: UnsignedDecimalString,
  tickSize: UnsignedDecimalString,
  baseLotDecimals: z.number().int().min(0).max(12),
  takerFeeMicro: z.number().int().min(0).max(100_000),
});
export type Position = z.infer<typeof PositionSchema>;

export const BookLevelSchema = z.object({
  priceTicks: UnsignedDecimalString,
  baseLots: UnsignedDecimalString,
});
export type BookLevel = z.infer<typeof BookLevelSchema>;

export const BookSchema = z.object({
  symbol: Symbol,
  bids: z.array(BookLevelSchema),
  asks: z.array(BookLevelSchema),
});
export type Book = z.infer<typeof BookSchema>;

export const PlanStatusSchema = z.enum(["NO_ACTION", "FEASIBLE", "NO_FEASIBLE_PLAN_FOUND", "UNSUPPORTED", "STALE_DATA"]);
export type PlanStatus = z.infer<typeof PlanStatusSchema>;

export const OrderSideSchema = z.enum(["BUY", "SELL"]);
export type OrderSide = z.infer<typeof OrderSideSchema>;

export const ReductionSchema = z.object({
  symbol: Symbol,
  side: OrderSideSchema,
  baseLots: UnsignedDecimalString,
  priceLimitTicks: UnsignedDecimalString,
  reduceOnly: z.literal(true),
  minimumFillLots: UnsignedDecimalString,
  expectedFillPriceTicks: UnsignedDecimalString,
  worstLevelPriceTicks: UnsignedDecimalString,
  notionalAtMarkAtoms: UnsignedDecimalString,
  feeAtoms: UnsignedDecimalString,
  costAtoms: UnsignedDecimalString,
});
export type Reduction = z.infer<typeof ReductionSchema>;

export const ScenarioResultSchema = z.object({
  scenarioId: z.string(),
  maintenanceSurplusAtoms: DecimalString,
  effectiveCollateralAtoms: DecimalString,
  maintenanceMarginAtoms: DecimalString,
  riskTier: z.string(),
  meetsPolicy: z.boolean(),
});
export type ScenarioResult = z.infer<typeof ScenarioResultSchema>;

export const SearchMetadataSchema = z.object({
  gridStepBps: z.number().int(),
  refineStepBps: z.number().int(),
  candidatesInGrid: z.number().int(),
  candidatesAfterPrefilter: z.number().int(),
  candidatesEvaluated: z.number().int(),
  refinementCandidatesEvaluated: z.number().int(),
  exhaustiveWithinGrid: z.boolean(),
  stoppedBy: z.enum(["FIRST_FEASIBLE_IN_OBJECTIVE_ORDER", "GRID_EXHAUSTED", "CANDIDATE_LIMIT", "DEADLINE", "NOT_RUN"]),
  elapsedMs: z.number(),
});
export type SearchMetadata = z.infer<typeof SearchMetadataSchema>;
