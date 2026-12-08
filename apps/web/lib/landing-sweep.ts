import { PlanStatusSchema } from "@rivorn/risk-core";
import { MICRO_DENOMINATOR, UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";

const Sweep = z.object({
  recordedAt: z.iso.datetime(),
  snapshotHash: z.string().regex(/^[a-f0-9]{64}$/),
  scenarios: z.array(z.string()).min(1),
  rows: z.array(z.object({
    bufferUsd: UnsignedDecimalString,
    locked: z.array(z.string()),
    status: PlanStatusSchema,
    rivornReducedAtoms: UnsignedDecimalString.nullable(),
    closeLargestFirst: z.object({ feasible: z.boolean(), grossReducedAtoms: UnsignedDecimalString }),
  })).min(1),
});

const ReceiptInputs = z.object({
  snapshotHash: Sweep.shape.snapshotHash,
  scenarios: z.array(z.object({ id: z.string() })).min(1),
  policy: z.object({ minStressBufferAtoms: UnsignedDecimalString, lockedSymbols: z.array(z.string()) }),
});

function sameMembers(left: readonly string[], right: readonly string[]) {
  const expected = right.toSorted();
  return left.length === expected.length && left.toSorted().every((value, index) => value === expected[index]);
}

export function summarizeSweep(input: unknown, receiptInputs: unknown) {
  const { rows, recordedAt, snapshotHash, scenarios } = Sweep.parse(input);
  const receipt = ReceiptInputs.parse(receiptInputs);
  const feasible = rows.filter(row => row.closeLargestFirst.feasible);
  const less = feasible.filter(row =>
    (row.status === "FEASIBLE" || row.status === "NO_ACTION") &&
    row.rivornReducedAtoms !== null &&
    BigInt(row.rivornReducedAtoms) < BigInt(row.closeLargestFirst.grossReducedAtoms));
  const sameSnapshot = snapshotHash === receipt.snapshotHash && sameMembers(scenarios, receipt.scenarios.map(scenario => scenario.id));
  const matched = sameSnapshot && feasible.find(row =>
    BigInt(row.bufferUsd) * MICRO_DENOMINATOR === BigInt(receipt.policy.minStressBufferAtoms) &&
    sameMembers(row.locked, receipt.policy.lockedSymbols));
  return {
    recordedAt, policies: rows.length, largestFeasible: feasible.length, rivornCutLess: less.length,
    recordedLargestCutAtoms: matched ? matched.closeLargestFirst.grossReducedAtoms : null,
  };
}
