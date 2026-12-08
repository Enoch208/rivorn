import { DecimalString, UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";
import { PlanStatusSchema, ReductionSchema, ScenarioResultSchema, SearchMetadataSchema, Symbol } from "./schemas";

export const StrategySchema = z.enum(["RIVORN", "PRO_RATA", "FULL_CLOSE", "DO_NOTHING", "CLOSE_LARGEST_FIRST"]);
export type Strategy = z.infer<typeof StrategySchema>;

export const StrategySummarySchema = z.object({
  strategy: StrategySchema,
  feasible: z.boolean(),
  reason: z.string().nullable(),
  trimBps: z.number().int().nullable(),
  lotsBySymbol: z.record(Symbol, UnsignedDecimalString),
  grossReducedAtoms: UnsignedDecimalString,
  grossRetainedAtoms: UnsignedDecimalString,
  costAtoms: UnsignedDecimalString,
  worstSurplusAtoms: DecimalString.nullable(),
  results: z.array(ScenarioResultSchema),
  candidatesEvaluated: z.number().int(),
  granularity: z.string(),
});
export type StrategySummary = z.infer<typeof StrategySummarySchema>;

export const ComparisonSchema = z.object({
  rivorn: StrategySummarySchema.nullable(),
  proRata: StrategySummarySchema,
  fullClose: StrategySummarySchema,
  doNothing: StrategySummarySchema.optional(),
  closeLargestFirst: StrategySummarySchema.extend({ closedSymbols: z.array(Symbol).optional() }).optional(),
  exposurePreservedVsProRataAtoms: DecimalString.nullable(),
  reductionSavedVsProRataBps: z.number().int().nullable(),
  comparable: z.boolean(),
  note: z.string(),
});
export type Comparison = z.infer<typeof ComparisonSchema>;

export const ResidualStateSchema = z.object({
  filledSymbols: z.array(Symbol),
  results: z.array(ScenarioResultSchema),
  meetsPolicy: z.boolean(),
});
export type ResidualState = z.infer<typeof ResidualStateSchema>;

export const PlanSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  status: PlanStatusSchema,
  environment: z.string(),
  snapshotHash: z.string(),
  policyHash: z.string(),
  scenarioSetHash: z.string(),
  modelVersion: z.string(),
  objective: z.literal("MIN_GROSS_REDUCED_THEN_COST_THEN_ORDER_COUNT_THEN_SYMBOL"),
  createdAtMs: z.number().int(),
  expiresAtMs: z.number().int(),
  actions: z.array(ReductionSchema),
  before: z.array(ScenarioResultSchema),
  projectedAfter: z.array(ScenarioResultSchema),
  grossExposureBeforeAtoms: UnsignedDecimalString,
  grossExposureReducedAtoms: UnsignedDecimalString,
  grossExposureRetainedAtoms: UnsignedDecimalString,
  estimatedExecutionCostAtoms: UnsignedDecimalString,
  search: SearchMetadataSchema,
  comparison: ComparisonSchema.nullable(),
  residualStates: z.array(ResidualStateSchema),
  closestCandidate: StrategySummarySchema.nullable(),
  reasonCodes: z.array(z.string()),
});
export type Plan = z.infer<typeof PlanSchema>;
