import { PlanSchema, PolicySchema, ScenarioSchema } from "@rivorn/risk-core";
import { z } from "zod";
import { ExecutionResultSchema } from "./execution-schema";

const Hash = z.string().regex(/^[0-9a-f]{64}$/);

export const RECEIPT_VERSION = "rivorn-receipt/1";

export const PinnedProgramRefSchema = z.object({
  file: z.string(),
  programId: z.string(),
  sha256: Hash,
});

export const ReceiptBodySchema = z.object({
  schemaVersion: z.literal(1),
  kind: z.literal("rivorn.recovery-receipt"),
  receiptVersion: z.literal(RECEIPT_VERSION),
  createdAtMs: z.number().int(),
  environment: z.literal("LOCAL_PHOENIX_VM"),
  sourceLabel: z.string(),
  versions: z.object({ sdk: z.string(), model: z.string() }),
  inputs: z.object({
    captureHash: Hash,
    labHash: Hash,
    programs: z.array(PinnedProgramRefSchema),
    snapshotHash: Hash,
    policy: PolicySchema,
    scenarios: z.array(ScenarioSchema),
  }),
  plan: PlanSchema,
  planHash: Hash,
  execution: ExecutionResultSchema,
  executionHash: Hash,
  verification: z.object({ command: z.string(), note: z.string() }),
});
export type ReceiptBody = z.infer<typeof ReceiptBodySchema>;

export const ReceiptSchema = ReceiptBodySchema.extend({ receiptId: z.string(), receiptHash: Hash });
export type Receipt = z.infer<typeof ReceiptSchema>;
