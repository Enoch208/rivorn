import { planForSnapshot } from "@rivorn/phoenix-adapter";
import { type Receipt, ReceiptSchema, type VerificationCheck, receiptIntegrityChecks } from "@rivorn/receipts";
import { canonicalHash } from "@rivorn/shared";
import { buildFixtureExchange } from "./exchange";
import { type ExecutionEnvironment, executePlan } from "./execute";
import { snapshotFromVm } from "./vm-snapshot";

const check = (id: string, label: string, passed: boolean, detail: string): VerificationCheck => ({ id, label, passed, detail });

const comparable = (receipt: Receipt["execution"]) => ({
  status: receipt.status,
  reasonCodes: receipt.reasonCodes,
  orders: receipt.orders.map((order) => ({ ...order, signature: null })),
  postStateHash: receipt.postStateHash,
  observedAfter: receipt.observedAfter,
  observedGrossReducedAtoms: receipt.observedGrossReducedAtoms,
  observedFeeAtoms: receipt.observedFeeAtoms,
});

export const inputChecks = (receipt: Receipt, environment: ExecutionEnvironment): VerificationCheck[] => {
  const pinned = new Map(environment.programs.manifest.programs.map((program) => [program.programId, program.sha256]));
  const captureHash = canonicalHash(environment.capture);
  const labHash = canonicalHash(environment.lab);
  return [
    check("capture", "Market capture matches the committed fixture", captureHash === receipt.inputs.captureHash, captureHash),
    check("lab", "Recovery-lab account matches the committed fixture", labHash === receipt.inputs.labHash, labHash),
    check(
      "programs",
      "Phoenix program binaries match the receipt's sha256 pins",
      receipt.inputs.programs.every((program) => pinned.get(program.programId) === program.sha256),
      receipt.inputs.programs.map((program) => `${program.file} ${program.sha256.slice(0, 12)}`).join(", "),
    ),
  ];
};

export const replayReceipt = async (candidate: unknown, environment: ExecutionEnvironment): Promise<VerificationCheck[]> => {
  const integrity = receiptIntegrityChecks(candidate);
  const parsed = ReceiptSchema.safeParse(candidate);
  if (!parsed.success || integrity.some((item) => !item.passed)) {
    return integrity;
  }
  const receipt = parsed.data;
  const inputs = inputChecks(receipt, environment);
  if (inputs.some((item) => !item.passed)) {
    return [...integrity, ...inputs];
  }
  const snapshot = await snapshotFromVm(await buildFixtureExchange(environment.capture, environment.lab, environment.programs));
  const plan = planForSnapshot({ snapshot, scenarios: receipt.inputs.scenarios, policy: receipt.inputs.policy, createdAtMs: receipt.plan.createdAtMs });
  const execution = await executePlan(
    { snapshot, scenarios: receipt.inputs.scenarios, policy: receipt.inputs.policy, plan, marketCondition: receipt.execution.marketCondition, nowMs: receipt.plan.createdAtMs },
    environment,
  );
  const sameExecution = canonicalHash(comparable(execution)) === canonicalHash(comparable(receipt.execution));
  return [
    ...integrity,
    ...inputs,
    check("snapshot", "Rebuilt sandbox reproduces the planned pre-state", snapshot.snapshotHash === receipt.inputs.snapshotHash, snapshot.snapshotHash),
    check("plan", "Re-planning reproduces the same plan id and actions", plan.id === receipt.plan.id && canonicalHash(plan.actions) === canonicalHash(receipt.plan.actions), plan.id),
    check("execution", "Re-execution reproduces fills, post-state and scenario results", sameExecution, execution.postStateHash ?? "no post-state"),
  ];
};
