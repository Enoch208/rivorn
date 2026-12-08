import { verifySnapshot } from "@rivorn/phoenix-adapter";
import { buildReceipt } from "@rivorn/receipts";
import { executePlan, replayReceipt } from "@rivorn/sandbox";
import { canonicalHash } from "@rivorn/shared";
import type { ExecuteRequestBody, ExecuteResponse, VerifyResponse } from "../contracts";
import { ExecuteResponseSchema, VerifyResponseSchema } from "../contracts";
import { pinnedProgramRefs, sandboxEnvironment } from "./environment";
import { ApiFailure } from "./respond";

export const executeResponse = async (body: ExecuteRequestBody): Promise<ExecuteResponse> => {
  const snapshot = verifySnapshot(body.snapshot);
  if (snapshot.environment !== "LOCAL_PHOENIX_VM") {
    throw new ApiFailure(403, "READ_ONLY_ENVIRONMENT", "Only recovery-lab snapshots on Phoenix program binaries in LiteSVM (local) can be executed.");
  }
  if (body.approval.planId !== body.plan.id) {
    throw new ApiFailure(409, "APPROVAL_DOES_NOT_MATCH_PLAN", `approval names ${body.approval.planId}, plan is ${body.plan.id}`);
  }
  const environment = sandboxEnvironment();
  const execution = await executePlan(
    { snapshot, scenarios: body.scenarios, policy: body.policy, plan: body.plan, marketCondition: body.marketCondition, nowMs: Date.now() },
    environment,
  );
  const receipt = buildReceipt({
    captureHash: canonicalHash(environment.capture),
    labHash: canonicalHash(environment.lab),
    programs: pinnedProgramRefs(environment),
    policy: body.policy,
    scenarios: body.scenarios,
    plan: body.plan,
    execution,
    createdAtMs: Date.now(),
  });
  return ExecuteResponseSchema.parse({ execution, receipt });
};

export const verifyResponse = async (receipt: unknown): Promise<VerifyResponse> => {
  const started = performance.now();
  const checks = await replayReceipt(receipt, sandboxEnvironment());
  return VerifyResponseSchema.parse({ passed: checks.every((check) => check.passed), checks, replayMs: performance.now() - started });
};
