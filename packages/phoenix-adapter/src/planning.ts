import { type Plan, type Policy, type Scenario, planRecovery } from "@rivorn/risk-core";
import { PHOENIX_RULES, createPhoenixEvaluator } from "./evaluator";
import type { Snapshot } from "./schemas";
import { booksOf, positionsOf } from "./snapshot";
import { freshnessIssue, unsupportedReasons } from "./support";

export const PLAN_VALID_FOR_MS = 120_000;
export const MAX_LIVE_DATA_AGE_MS = 120_000;

export interface SnapshotPlanInput {
  readonly snapshot: Snapshot;
  readonly scenarios: readonly Scenario[];
  readonly policy: Policy;
  readonly createdAtMs: number;
}

export const planForSnapshot = ({ snapshot, scenarios, policy, createdAtMs }: SnapshotPlanInput): Plan => {
  const unsupported = unsupportedReasons(snapshot);
  return planRecovery({
    positions: unsupported.length > 0 ? [] : positionsOf(snapshot),
    books: booksOf(snapshot),
    policy,
    evaluate: createPhoenixEvaluator(snapshot, scenarios),
    rules: PHOENIX_RULES,
    dataIssue: freshnessIssue(snapshot, createdAtMs, MAX_LIVE_DATA_AGE_MS),
    unsupportedReasons: unsupported,
    now: () => performance.now(),
    snapshotHash: snapshot.snapshotHash,
    environment: snapshot.environment,
    scenarios,
    createdAtMs,
    validForMs: PLAN_VALID_FOR_MS,
  });
};
