import { address } from "@solana/kit";
import { buildFixtureExchange, loadCapture, loadRecoveryLab, snapshotFromVm, venueFromContext, verifiedProgramPaths } from "@rivorn/sandbox";
import { beforeAll, describe, expect, it } from "vitest";
import { SimulationRequestSchema } from "../../apps/web/lib/simulation-contract";
import { compileReductions, parseOrderSimulation, planForSnapshot, positionsOf } from "@rivorn/phoenix-adapter";

const localOrderEvidence = async () => {
  const lab = loadRecoveryLab();
  const exchange = await buildFixtureExchange(loadCapture(), lab, verifiedProgramPaths());
  const before = await snapshotFromVm(exchange);
  const metadata = await exchange.ctx.metadata();
  const venue = {
    ...venueFromContext(exchange.ctx, metadata),
    symbolsByAsset: Object.fromEntries([...metadata.markets.values()].map((m) => [m.assetId, m.symbol])),
  };
  const { actions } = planForSnapshot({ snapshot: before, policy: lab.policy, scenarios: lab.scenarios, createdAtMs: before.source.observedAtMs });
  const [action] = actions;
  if (!action) throw new Error("Expected a fixture plan order");
  const [order] = compileReductions(venue, before.account, [action]);
  if (!order?.compiled.inspectionPassed) throw new Error("Fixture order failed inspection");
  const sent = await exchange.ctx.trySend([order.instruction], exchange.trader);
  const after = await snapshotFromVm(exchange);
  const accounts = [before.account.traderAccount, ...venue.globalTraderIndex, ...venue.activeTraderBuffer].map((key) => {
    const account = exchange.ctx.vm.getAccount(address(key));
    if (!account.exists) throw new Error(`Missing fixture account ${key}`);
    return { owner: account.programAddress, data: [Buffer.from(account.data).toString("base64"), "base64"] };
  });
  return {
    venue, trader: before.account, action, actions, instructions: [order.instruction], slot: (await exchange.ctx.metadata()).slot,
    value: { err: null, unitsConsumed: sent.metadata.computeUnitsConsumed(), logs: sent.metadata.logs(), accounts },
    expected: Object.fromEntries(positionsOf(after).map((p) => [p.symbol, p.signedBaseLots])),
  };
};

let evidence: Awaited<ReturnType<typeof localOrderEvidence>>;
beforeAll(async () => { evidence = await localOrderEvidence(); });
const parse = (value: unknown) =>
  parseOrderSimulation({ context: { slot: evidence.slot }, value }, evidence.venue, evidence.trader, evidence.action, evidence.instructions);

describe("Phoenix simulation evidence", () => {
  it("decodes position lots from the Phoenix accounts after a real fixture order", () => {
    const result = parse(evidence.value);
    expect(result).toMatchObject({
      status: "accepted", error: null, slot: evidence.slot.toString(), computeUnits: evidence.value.unitsConsumed.toString(),
      postState: { positions: evidence.expected },
    });
    expect(result.logs).toContain(evidence.value.logs.at(-1));
    expect(result.logs.length).toBeLessThanOrEqual(8);
  });

  it("preserves the instruction index and custom program error on rejection", () => {
    const err = { InstructionError: [1n, { Custom: 24578n }] };
    expect(parse({ ...evidence.value, err })).toMatchObject({
      status: "rejected", error: { InstructionError: [1, { Custom: 24578 }] }, programErrorName: null, postState: null,
    });
  });

  it("names the IOC refusal when the failing invocation and RPC code agree", () => {
    const program = evidence.venue.programId;
    const logs = [`Program ${program} invoke [1]`, `Program ${program} failed: custom program error: 0x6002`];
    expect(parse({ err: { InstructionError: [0, { Custom: 24578 }] }, logs })).toMatchObject({
      status: "rejected", programErrorName: "OrderIocMinimumNotMet", postState: null,
    });
  });

  it("reports pre-program failure even when the RPC supplies no logs or units", () => {
    expect(parse({ err: "InsufficientFundsForFee", logs: null })).toMatchObject({
      status: "rejected", error: "InsufficientFundsForFee", logs: [], computeUnits: null, postState: null,
    });
  });

  it("keeps an omitted account distinct from a closed position", () => {
    const accounts = evidence.value.accounts.map(() => null);
    expect(parse({ ...evidence.value, accounts })).toMatchObject({
      status: "accepted", postState: { source: "unavailable", reason: "RPC omitted a requested Phoenix account" },
    });
  });

  it("identifies missing or malformed RPC verdicts", () => {
    expect(() => parse({ logs: [] })).toThrow();
    expect(() => parse({ err: {}, logs: [] })).toThrow();
  });
});

describe("live plan reduction requests", () => {
  const body = () => ({ authority: evidence.trader.authority, reductions: evidence.actions });
  it("accepts the solver's multi-market reductions", () => {
    expect(evidence.actions.length).toBeGreaterThan(1);
    expect(SimulationRequestSchema.parse(body())).toEqual(body());
  });

  it("rejects duplicate markets and additional request fields", () => {
    expect(() => SimulationRequestSchema.parse({ ...body(), reductions: [evidence.action, evidence.action] })).toThrow();
    expect(() => SimulationRequestSchema.parse({ ...body(), instructions: [] })).toThrow();
    expect(() => SimulationRequestSchema.parse({ ...body(), authority: "not-an-address" })).toThrow();
  });

  it("requires native-sized all-or-none reduce-only orders", () => {
    for (const override of [
      { minimumFillLots: "0" }, { minimumFillLots: "1" }, { reduceOnly: false }, { priceLimitTicks: "0" },
      { baseLots: "18446744073709551616", minimumFillLots: "18446744073709551616" },
    ]) {
      expect(() => SimulationRequestSchema.parse({ ...body(), reductions: [{ ...evidence.action, ...override }] })).toThrow();
    }
  });
});
