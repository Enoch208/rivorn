import { CompiledOrderSchema } from "@rivorn/phoenix-adapter";
import { ScenarioResultSchema } from "@rivorn/risk-core";
import { DecimalString, UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";

const Hash = z.string().regex(/^[0-9a-f]{64}$/);

export const ObservedFillSchema = z.object({
  baseLots: UnsignedDecimalString,
  priceTicks: UnsignedDecimalString,
  quoteAtoms: UnsignedDecimalString,
});

export const OrderOutcomeSchema = z.enum(["FILLED", "REJECTED_BY_PROGRAM", "BLOCKED_BY_INSPECTION", "NOT_SENT"]);
export type OrderOutcome = z.infer<typeof OrderOutcomeSchema>;

export const OrderExecutionSchema = z.object({
  order: CompiledOrderSchema,
  outcome: OrderOutcomeSchema,
  errorName: z.string().nullable(),
  errorMessage: z.string().nullable(),
  signature: z.string().nullable(),
  computeUnits: UnsignedDecimalString.nullable(),
  fills: z.array(ObservedFillSchema),
  filledLots: UnsignedDecimalString,
  averagePriceTicks: UnsignedDecimalString.nullable(),
  takerFeeAtoms: UnsignedDecimalString,
  expectedFillPriceTicks: UnsignedDecimalString,
  expectedFeeAtoms: UnsignedDecimalString,
  positionBeforeLots: DecimalString,
  positionAfterLots: DecimalString,
});
export type OrderExecution = z.infer<typeof OrderExecutionSchema>;

export const ExecutionStatusSchema = z.enum(["COMPLETED", "PARTIAL", "NOT_EXECUTED"]);
export type ExecutionStatus = z.infer<typeof ExecutionStatusSchema>;

export const MarketConditionSchema = z.enum(["AS_PLANNED", "TOP_OF_BOOK_PULLED"]);
export type MarketCondition = z.infer<typeof MarketConditionSchema>;

export const ExecutionResultSchema = z.object({
  schemaVersion: z.literal(1),
  planId: z.string(),
  snapshotHash: Hash,
  environment: z.literal("LOCAL_PHOENIX_VM"),
  sourceLabel: z.string(),
  marketCondition: MarketConditionSchema,
  marketConditionNote: z.string().nullable(),
  preStateHash: Hash,
  preStateMatches: z.boolean(),
  status: ExecutionStatusSchema,
  reasonCodes: z.array(z.string()),
  orders: z.array(OrderExecutionSchema),
  postStateHash: Hash.nullable(),
  observedAfter: z.array(ScenarioResultSchema),
  observedMeetsPolicy: z.boolean(),
  observedGrossReducedAtoms: UnsignedDecimalString,
  observedFeeAtoms: UnsignedDecimalString,
  timings: z.object({ rebuildMs: z.number().min(0), executeMs: z.number().min(0), reconcileMs: z.number().min(0) }),
});
export type ExecutionResult = z.infer<typeof ExecutionResultSchema>;
