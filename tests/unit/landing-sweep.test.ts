import { describe, expect, it } from "vitest";
import sweep from "../../benchmarks/policy-sweep.json";
import receipt from "../../receipts/demo-receipt.json";
import { summarizeSweep } from "../../apps/web/lib/landing-sweep";

describe("landing policy sweep", () => {
  it("reconciles the published policies and the recorded lab comparison", () => {
    expect(summarizeSweep(sweep, receipt.inputs)).toEqual({
      recordedAt: sweep.recordedAt, policies: 36, largestFeasible: 32, rivornCutLess: 32,
      recordedLargestCutAtoms: "59120000000",
    });
  });

  it("compares integer atoms exactly and excludes ties and unqualified plans", () => {
    const comparator = { feasible: true, grossReducedAtoms: "9007199254740993" };
    const row = { ...sweep.rows[0], status: "FEASIBLE", rivornReducedAtoms: "9007199254740992", closeLargestFirst: comparator };
    const summary = summarizeSweep({ ...sweep, rows: [
      row, { ...row, rivornReducedAtoms: comparator.grossReducedAtoms },
      { ...row, closeLargestFirst: { ...comparator, feasible: false } },
      { ...row, rivornReducedAtoms: null, status: "NO_FEASIBLE_PLAN_FOUND" },
    ] }, receipt.inputs);
    expect(summary).toMatchObject({ policies: 4, largestFeasible: 3, rivornCutLess: 1, recordedLargestCutAtoms: null });
  });

  it("withholds the demo amount for other snapshots, shocks or lock sets", () => {
    for (const inputs of [
      { ...receipt.inputs, snapshotHash: receipt.receiptHash },
      { ...receipt.inputs, scenarios: receipt.inputs.scenarios.slice(1) },
      { ...receipt.inputs, policy: { ...receipt.inputs.policy, lockedSymbols: ["SOL", "BTC"] } },
    ]) expect(summarizeSweep(sweep, inputs).recordedLargestCutAtoms).toBeNull();
  });

  it("rejects a missing comparator", () => {
    expect(() => summarizeSweep({ ...sweep, rows: [{ ...sweep.rows[0], closeLargestFirst: undefined }] }, receipt.inputs)).toThrow();
  });
});
