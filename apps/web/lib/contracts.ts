import { SnapshotSchema } from "@rivorn/phoenix-adapter";
import { CompiledOrderSchema, ExecutionResultSchema, InspectionCheckSchema, MarketConditionSchema, PinnedProgramRefSchema, ReceiptSchema } from "@rivorn/receipts";
import { PlanSchema, PolicySchema, ScenarioSchema } from "@rivorn/risk-core";
import { z } from "zod";

export const ApiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const MarketRowSchema = z.object({
  symbol: z.string(),
  markPriceUsd: z.string(),
  bestBidUsd: z.string().nullable(),
  bestAskUsd: z.string().nullable(),
  statsTimestampMs: z.number().int(),
  bookSlot: z.number().int().nullable(),
});
export type MarketRow = z.infer<typeof MarketRowSchema>;

export const MarketsResponseSchema = z.object({
  sourceLabel: z.string(),
  observedAtMs: z.number().int(),
  rows: z.array(MarketRowSchema),
});
export type MarketsResponse = z.infer<typeof MarketsResponseSchema>;

export const PositionViewSchema = z.object({
  symbol: z.string(),
  side: z.enum(["LONG", "SHORT"]),
  baseLots: z.string(),
  sizeUnits: z.string(),
  markPriceTicks: z.string(),
  markPriceUsd: z.string(),
  entryPriceUsd: z.string().nullable(),
  notionalAtoms: z.string(),
  unrealizedPnlAtoms: z.string(),
  shareOfGrossBps: z.number().int(),
});
export type PositionView = z.infer<typeof PositionViewSchema>;

export const CurrentMarginSchema = z.object({
  collateralAtoms: z.string(),
  effectiveCollateralAtoms: z.string(),
  maintenanceMarginAtoms: z.string(),
  maintenanceSurplusAtoms: z.string(),
  riskTier: z.string(),
  grossNotionalAtoms: z.string(),
});
export type CurrentMargin = z.infer<typeof CurrentMarginSchema>;

export const WorkspaceResponseSchema = z.object({
  mode: z.enum(["RECOVERY_LAB", "LIVE_READ_ONLY"]),
  label: z.string(),
  snapshot: SnapshotSchema,
  positions: z.array(PositionViewSchema),
  current: CurrentMarginSchema,
  scenarios: z.array(ScenarioSchema).min(1).max(4),
  policy: PolicySchema,
  executable: z.boolean(),
  executionNote: z.string(),
  programs: z.array(PinnedProgramRefSchema),
  buildMs: z.number().min(0),
});
export type WorkspaceResponse = z.infer<typeof WorkspaceResponseSchema>;

export const InspectRequestSchema = z.object({
  authority: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/),
});

export const PlanRequestSchema = z.object({
  snapshot: SnapshotSchema,
  scenarios: z.array(ScenarioSchema).min(1).max(4),
  policy: PolicySchema,
});
export type PlanRequestBody = z.infer<typeof PlanRequestSchema>;

export const PlanResponseSchema = z.object({
  plan: PlanSchema,
  orders: z.array(CompiledOrderSchema),
  ordersNote: z.string(),
  planMs: z.number().min(0),
});
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

export const ExecuteRequestSchema = PlanRequestSchema.extend({
  plan: PlanSchema,
  approval: z.object({ planId: z.string(), acknowledged: z.literal(true) }),
  marketCondition: MarketConditionSchema,
});
export type ExecuteRequestBody = z.infer<typeof ExecuteRequestSchema>;

export const ExecuteResponseSchema = z.object({
  execution: ExecutionResultSchema,
  receipt: ReceiptSchema,
});
export type ExecuteResponse = z.infer<typeof ExecuteResponseSchema>;

export const VerifyRequestSchema = z.object({ receipt: ReceiptSchema });

export const VerifyResponseSchema = z.object({
  passed: z.boolean(),
  checks: z.array(InspectionCheckSchema),
  replayMs: z.number().min(0),
});
export type VerifyResponse = z.infer<typeof VerifyResponseSchema>;

export const API_ROUTES = {
  markets: "/api/markets",
  lab: "/api/lab",
  inspect: "/api/accounts/inspect",
  plans: "/api/plans",
  executions: "/api/executions",
  verify: "/api/receipts/verify",
} as const;
