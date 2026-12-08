import { bookFromLevels, currentMargin, planForSnapshot, positionsOf, verifySnapshot } from "@rivorn/phoenix-adapter";
import {
  type FixtureExchange,
  MIRROR_DEPTH,
  buildFixtureExchange,
  loadCapture,
  loadRecoveryLab,
  snapshotFromVm,
  verifiedProgramPaths,
} from "@rivorn/sandbox";
import { beforeAll, describe, expect, it } from "vitest";

const capture = loadCapture();
const lab = loadRecoveryLab();
let exchange: FixtureExchange;

beforeAll(async () => {
  exchange = await buildFixtureExchange(capture, lab, verifiedProgramPaths());
});

describe("fixture exchange on Phoenix program binaries", () => {
  it("opens exactly the recovery-lab positions", async () => {
    const snapshot = await snapshotFromVm(exchange);
    const bySymbol = Object.fromEntries(positionsOf(snapshot).map((position) => [position.symbol, position.signedBaseLots]));
    expect(bySymbol).toEqual({ SOL: "100000", BTC: "12000", ETH: "-20000" });
  });

  it("mirrors the captured top-of-book levels at exact ticks", async () => {
    const snapshot = await snapshotFromVm(exchange);
    for (const market of capture.markets) {
      const expected = bookFromLevels(market.config, market.book, MIRROR_DEPTH);
      const observed = snapshot.books.find((book) => book.symbol === market.config.symbol);
      expect(observed).toEqual(expected);
    }
  });

  it("matches the on-chain Hawkeye margin with the SDK calculator", async () => {
    const snapshot = await snapshotFromVm(exchange);
    const onChain = await exchange.ctx.margin(exchange.trader);
    const sdk = currentMargin(snapshot).margin;
    expect(BigInt(sdk.effectiveCollateralQuoteLots)).toBe(onChain.effectiveCollateralQuoteLots);
    expect(BigInt(sdk.maintenanceMarginQuoteLots)).toBe(onChain.maintenanceMarginQuoteLots);
  });

  it("produces the same snapshot hash from an independent rebuild", async () => {
    const first = await snapshotFromVm(exchange);
    const rebuilt = await buildFixtureExchange(capture, lab, verifiedProgramPaths());
    const second = await snapshotFromVm(rebuilt);
    expect(verifySnapshot(second).snapshotHash).toBe(first.snapshotHash);
  });

  it("plans a reduce-only recovery that keeps more exposure than pro-rata", async () => {
    const snapshot = await snapshotFromVm(exchange);
    const plan = planForSnapshot({ snapshot, scenarios: lab.scenarios, policy: lab.policy, createdAtMs: 0 });
    expect(plan.status).toBe("FEASIBLE");
    expect(plan.before.some((result) => !result.meetsPolicy)).toBe(true);
    expect(plan.projectedAfter.every((result) => result.meetsPolicy)).toBe(true);
    expect(plan.actions.every((action) => action.reduceOnly)).toBe(true);
    const preserved = BigInt(plan.comparison?.exposurePreservedVsProRataAtoms ?? "0");
    expect(preserved > 0n).toBe(true);
  });
});
