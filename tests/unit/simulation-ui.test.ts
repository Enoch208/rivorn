import { planForSnapshot, sealSnapshot } from "@rivorn/phoenix-adapter";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { approvalBlock, type Planned } from "../../apps/web/lib/client/approval";
import { matchesApprovedOrders, orderEvidence } from "../../apps/web/lib/client/simulation";
import type { WorkspaceResponse } from "../../apps/web/lib/contracts";
import { LIVE_EXAMPLES, selectLiveExample } from "../../apps/web/lib/live-example";
import { ApiFailure } from "../../apps/web/lib/server/respond";
import { recoveryLabWorkspace } from "../../apps/web/lib/server/workspace";
import { SimulationResponseSchema } from "../../apps/web/lib/simulation-contract";

const accepted = {
  symbol: "SOL", side: "BUY", baseLots: "2586", priceLimitTicks: "6069",
  slot: "478995674", computeUnits: "120344", logs: ["Program log: Phoenix Eternal: Place Market Order"],
  status: "accepted", error: null, postState: { source: "traderAccount", positions: { SOL: "-256101" } },
} as const;
const captured = SimulationResponseSchema.parse({
  environment: "LIVE_READ_ONLY", source: "Solana mainnet RPC simulateTransaction", transactionMode: "INDEPENDENT_PER_ORDER",
  authority: "EfMwzsjP6RgvpzRB6ZN1ZWBDSLHCKm6DUgPiF3vESKne", traderAccount: "AjCrJWjAgCDpFU6pHmnnRCy5aPbcoVZW5C5wPYHSQ4HE",
  snapshotSlot: "478995659", snapshotPositions: { SOL: "-258687" }, orders: [accepted],
});

let workspace: WorkspaceResponse;
let prepared: Planned;
beforeAll(async () => {
  const lab = await recoveryLabWorkspace();
  const snapshot = sealSnapshot({ ...lab.snapshot, environment: "LIVE_READ_ONLY" });
  workspace = { ...lab, mode: "LIVE_READ_ONLY", executable: false, snapshot };
  const inputs = { snapshot, scenarios: lab.scenarios, policy: lab.policy };
  const plan = planForSnapshot({ ...inputs, createdAtMs: snapshot.source.marketDataTimestampMs });
  prepared = { inputs, response: { plan, orders: [], ordersNote: "", planMs: plan.search.elapsedMs } };
});

describe("live order approval", () => {
  it("admits a feasible live plan without locally compiled instructions", () => {
    expect(approvalBlock(workspace, prepared)).toBeUndefined();
  });

  it("requires actions and a matching live snapshot", () => {
    const { plan } = prepared.response;
    for (const overrides of [{ actions: [] }, { status: "STALE_DATA" as const }, { environment: "LOCAL_PHOENIX_VM" }, { snapshotHash: "" }]) {
      expect(approvalBlock(workspace, { ...prepared, response: { ...prepared.response, plan: { ...plan, ...overrides } } })).toBeTruthy();
    }
  });

  it("keeps the compiled instruction check in the lab path", () => {
    expect(approvalBlock({ ...workspace, mode: "RECOVERY_LAB", executable: true }, prepared)).toBe("No compiled orders available.");
  });
});

describe("simulation evidence", () => {
  it("binds the returned rows to the approved trader, market, side, quantity and limit", () => {
    expect(matchesApprovedOrders(captured, captured, [accepted])).toBe(true);
    expect(matchesApprovedOrders(captured, { ...captured, authority: captured.traderAccount }, [accepted])).toBe(false);
    expect(matchesApprovedOrders(captured, { ...captured, traderAccount: captured.authority }, [accepted])).toBe(false);
    expect(matchesApprovedOrders(captured, captured, [])).toBe(false);
    for (const overrides of [{ symbol: "BTC" }, { side: "SELL" as const }, { baseLots: "1" }, { priceLimitTicks: "5905" }]) {
      expect(matchesApprovedOrders(captured, captured, [{ ...accepted, ...overrides }])).toBe(false);
    }
  });

  it("displays signed lots in market units and distinguishes zero from a missing position", () => {
    const row = { ...accepted, logs: [...accepted.logs] };
    expect(orderEvidence(workspace.snapshot, captured.snapshotPositions, row)).toEqual({
      size: "25.86 SOL", before: "-2,586.87 SOL", after: "-2,561.01 SOL", rejection: null,
    });
    expect(orderEvidence(workspace.snapshot, {}, { ...row, postState: { source: "activeTraderBuffer", positions: { SOL: "0" } } }))
      .toMatchObject({ before: "Unavailable", after: "0 SOL" });
    expect(orderEvidence(workspace.snapshot, {}, { ...row, postState: { source: "traderAccount", positions: {} } }).after).toBe("Unavailable");
    expect(orderEvidence(workspace.snapshot, {}, { ...row, postState: { source: "unavailable", reason: "RPC omitted the trader account" } }).after)
      .toBe("Unavailable · RPC omitted the trader account");
  });

  it("preserves a named refusal and the RPC error when no program name was decoded", () => {
    const refusal = {
      ...accepted, logs: [], status: "rejected" as const, postState: null,
      error: { InstructionError: [1, { Custom: 24578 }] as [number, { Custom: number }] }, programErrorName: "OrderIocMinimumNotMet",
    };
    expect(orderEvidence(workspace.snapshot, captured.snapshotPositions, refusal))
      .toMatchObject({ rejection: "OrderIocMinimumNotMet", after: "No post-state" });
    expect(orderEvidence(workspace.snapshot, {}, { ...refusal, programErrorName: null }).rejection).toBe(JSON.stringify(refusal.error));
    expect(orderEvidence(workspace.snapshot, {}, { ...refusal, programErrorName: null, error: "InsufficientFundsForFee" }).rejection)
      .toBe("InsufficientFundsForFee");
  });
});

describe("live example selection", () => {
  it("stops after finding the first supported account with open positions", async () => {
    const read = vi.fn().mockResolvedValue(workspace);
    expect(await selectLiveExample(read)).toBe(workspace);
    expect(read.mock.calls).toEqual([[LIVE_EXAMPLES[0]?.authority]]);
  });

  it("tries the next authority after an empty, unreadable or unsupported account", async () => {
    const unsupported = { ...workspace, snapshot: { ...workspace.snapshot, marginInputs: { ...workspace.snapshot.marginInputs, nativeSolCollateralLamports: "1" } } };
    const empty = { ...workspace, positions: [] };
    for (const first of [() => Promise.resolve(empty), () => Promise.resolve(unsupported), () => Promise.reject(new Error("RPC timed out"))]) {
      const read = vi.fn().mockImplementationOnce(first).mockResolvedValueOnce(workspace);
      expect(await selectLiveExample(read)).toBe(workspace);
      expect(read.mock.calls).toEqual(LIVE_EXAMPLES.map(({ authority }) => [authority]));
    }
  });

  it("distinguishes empty accounts, unsupported positions and an unreadable account", async () => {
    const empty = { ...workspace, positions: [] };
    const missing = new ApiFailure(404, "ACCOUNT_NOT_FOUND", "No Phoenix trader account exists");
    const read = vi.fn().mockRejectedValueOnce(missing).mockResolvedValueOnce(empty);
    await expect(selectLiveExample(read)).rejects.toMatchObject({ code: "NO_OPEN_POSITIONS" });
    await expect(selectLiveExample(vi.fn().mockRejectedValueOnce(new Error("RPC timed out")).mockResolvedValueOnce(empty)))
      .rejects.toMatchObject({ code: "EXAMPLE_READ_FAILED", message: expect.stringContaining("RPC timed out") });
    const unsupported = { ...workspace, snapshot: { ...workspace.snapshot, marginInputs: { ...workspace.snapshot.marginInputs, nativeSolCollateralLamports: "1" } } };
    await expect(selectLiveExample(vi.fn().mockResolvedValue(unsupported))).rejects.toMatchObject({ code: "UNSUPPORTED_EXAMPLES" });
  });
});
