import { type Snapshot, planForSnapshot } from "@rivorn/phoenix-adapter";
import { buildReceipt, receiptIntegrityChecks } from "@rivorn/receipts";
import type { Plan } from "@rivorn/risk-core";
import {
  type ExecutionEnvironment,
  buildFixtureExchange,
  executePlan,
  loadCapture,
  loadRecoveryLab,
  replayReceipt,
  snapshotFromVm,
  verifiedProgramPaths,
} from "@rivorn/sandbox";
import { canonicalHash } from "@rivorn/shared";
import { beforeAll, describe, expect, it } from "vitest";

const environment: ExecutionEnvironment = { capture: loadCapture(), lab: loadRecoveryLab(), programs: verifiedProgramPaths() };
const { scenarios, policy } = environment.lab;
const createdAtMs = 1_000_000;
let snapshot: Snapshot;
let plan: Plan;

beforeAll(async () => {
  snapshot = await snapshotFromVm(await buildFixtureExchange(environment.capture, environment.lab, environment.programs));
  plan = planForSnapshot({ snapshot, scenarios, policy, createdAtMs });
});

const run = (overrides: Partial<Parameters<typeof executePlan>[0]> = {}) =>
  executePlan({ snapshot, scenarios, policy, plan, marketCondition: "AS_PLANNED", nowMs: createdAtMs, ...overrides }, environment);

describe("execution on Phoenix program binaries in LiteSVM", () => {
  it("fills every reduce-only order at the planned price and fee and meets the scenarios", async () => {
    const execution = await run();
    expect(execution.status).toBe("COMPLETED");
    expect(execution.preStateMatches).toBe(true);
    for (const order of execution.orders) {
      expect(order.outcome).toBe("FILLED");
      expect(order.filledLots).toBe(plan.actions[order.order.index]?.baseLots);
      expect(order.averagePriceTicks).toBe(order.expectedFillPriceTicks);
      expect(order.takerFeeAtoms).toBe(order.expectedFeeAtoms);
      expect(Math.abs(Number(order.positionAfterLots))).toBeLessThan(Math.abs(Number(order.positionBeforeLots)));
    }
    expect(execution.observedMeetsPolicy).toBe(true);
  });

  it("lets the Phoenix program refuse an order when liquidity inside its limit disappears", async () => {
    const execution = await run({ marketCondition: "TOP_OF_BOOK_PULLED" });
    const last = execution.orders[execution.orders.length - 1];
    expect(last?.outcome).toBe("REJECTED_BY_PROGRAM");
    expect(last?.errorName).toBe("OrderIocMinimumNotMet");
    expect(last?.positionAfterLots).toBe(last?.positionBeforeLots);
    expect(execution.status).toBe(execution.orders.length > 1 ? "PARTIAL" : "NOT_EXECUTED");
  });

  it("refuses a plan whose actions were altered after planning", async () => {
    const [first, ...rest] = plan.actions;
    if (!first) throw new Error("demo plan has no actions");
    const half = (BigInt(first.baseLots) / 2n).toString();
    const tampered = { ...plan, actions: [{ ...first, baseLots: half, minimumFillLots: half }, ...rest] };
    const execution = await run({ plan: tampered });
    expect(execution.status).toBe("NOT_EXECUTED");
    expect(execution.reasonCodes).toEqual(["PLAN_DOES_NOT_MATCH_INPUTS"]);
    expect(execution.orders.every((order) => order.outcome === "NOT_SENT")).toBe(true);
    const malformed = await run({ plan: { ...plan, actions: [{ ...first, minimumFillLots: (BigInt(first.baseLots) + 1n).toString() }, ...rest] } });
    expect(malformed.reasonCodes).toContain("INVALID_ACTION_SOL_MIN_FILL_EXCEEDS_SIZE");
  });

  it("refuses an expired plan without sending anything", async () => {
    const execution = await run({ nowMs: plan.expiresAtMs + 1 });
    expect(execution.reasonCodes).toEqual(["PLAN_EXPIRED"]);
    expect(execution.postStateHash).toBe(execution.preStateHash);
  });

  it("produces a receipt that replays and rejects tampering", async () => {
    const execution = await run();
    const receipt = buildReceipt({
      captureHash: canonicalHash(environment.capture),
      labHash: canonicalHash(environment.lab),
      programs: environment.programs.manifest.programs.map(({ file, programId, sha256 }) => ({ file, programId, sha256 })),
      policy,
      scenarios,
      plan,
      execution,
      createdAtMs,
    });
    const checks = await replayReceipt(receipt, environment);
    expect(checks.filter((item) => !item.passed)).toEqual([]);
    const forged = { ...receipt, execution: { ...receipt.execution, observedMeetsPolicy: !receipt.execution.observedMeetsPolicy } };
    expect(receiptIntegrityChecks(forged).find((item) => item.id === "execution-hash")?.passed).toBe(false);
  });
});
