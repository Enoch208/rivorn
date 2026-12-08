import { SDK_VERSION } from "@rivorn/phoenix-adapter";
import type { Plan, Policy, Scenario } from "@rivorn/risk-core";
import { canonicalHash } from "@rivorn/shared";
import type { z } from "zod";
import type { ExecutionResult } from "./execution-schema";
import { type PinnedProgramRefSchema, RECEIPT_VERSION, type Receipt, ReceiptBodySchema, ReceiptSchema } from "./receipt-schema";

export interface VerificationCheck {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
}

export interface ReceiptInputs {
  readonly captureHash: string;
  readonly labHash: string;
  readonly programs: readonly z.infer<typeof PinnedProgramRefSchema>[];
  readonly policy: Policy;
  readonly scenarios: readonly Scenario[];
  readonly plan: Plan;
  readonly execution: ExecutionResult;
  readonly createdAtMs: number;
}

export const RECEIPT_VERIFY_COMMAND = "pnpm receipt:verify <receipt.json>";

export const buildReceipt = (inputs: ReceiptInputs): Receipt => {
  const body = ReceiptBodySchema.parse({
    schemaVersion: 1,
    kind: "rivorn.recovery-receipt",
    receiptVersion: RECEIPT_VERSION,
    createdAtMs: inputs.createdAtMs,
    environment: "LOCAL_PHOENIX_VM",
    sourceLabel: inputs.execution.sourceLabel,
    versions: { sdk: SDK_VERSION, model: inputs.plan.modelVersion },
    inputs: {
      captureHash: inputs.captureHash,
      labHash: inputs.labHash,
      programs: inputs.programs,
      snapshotHash: inputs.plan.snapshotHash,
      policy: inputs.policy,
      scenarios: inputs.scenarios,
    },
    plan: inputs.plan,
    planHash: canonicalHash(inputs.plan),
    execution: inputs.execution,
    executionHash: canonicalHash(inputs.execution),
    verification: {
      command: RECEIPT_VERIFY_COMMAND,
      note: "Recomputes every hash, rebuilds the Phoenix sandbox from the pinned capture and programs, re-plans with the recorded policy and scenarios, re-executes, and compares fills, post-state and scenario results.",
    },
  });
  const receiptHash = canonicalHash(body);
  return ReceiptSchema.parse({ ...body, receiptId: `rcpt_${receiptHash.slice(0, 16)}`, receiptHash });
};

const check = (id: string, label: string, passed: boolean, detail: string): VerificationCheck => ({ id, label, passed, detail });

export const receiptIntegrityChecks = (candidate: unknown): VerificationCheck[] => {
  const parsed = ReceiptSchema.safeParse(candidate);
  if (!parsed.success) {
    return [check("schema", "Receipt matches schema rivorn-receipt/1", false, parsed.error.issues.slice(0, 3).map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))];
  }
  const receipt = parsed.data;
  const { receiptId, receiptHash, ...body } = receipt;
  const recomputed = canonicalHash(ReceiptBodySchema.parse(body));
  const planHash = canonicalHash(receipt.plan);
  const executionHash = canonicalHash(receipt.execution);
  return [
    check("schema", "Receipt matches schema rivorn-receipt/1", true, receipt.receiptVersion),
    check("receipt-hash", "Receipt hash recomputes", recomputed === receiptHash && receiptId === `rcpt_${receiptHash.slice(0, 16)}`, recomputed),
    check("plan-hash", "Plan hash recomputes", planHash === receipt.planHash, planHash),
    check("execution-hash", "Execution hash recomputes", executionHash === receipt.executionHash, executionHash),
    check("policy-hash", "Recorded policy matches the plan's policy hash", canonicalHash(receipt.inputs.policy) === receipt.plan.policyHash, receipt.plan.policyHash),
    check("scenario-hash", "Recorded scenarios match the plan's scenario hash", canonicalHash(receipt.inputs.scenarios) === receipt.plan.scenarioSetHash, receipt.plan.scenarioSetHash),
    check("links", "Execution references this plan and snapshot", receipt.execution.planId === receipt.plan.id && receipt.execution.snapshotHash === receipt.inputs.snapshotHash, receipt.plan.id),
  ];
};
