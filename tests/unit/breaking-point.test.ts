import { findBreakingPoint, surplusOf, type Scenario } from "@rivorn/risk-core";
import { describe, expect, it } from "vitest";
import { teachingEvaluator, teachingPosition } from "../support/teaching-model";

const book = [
  { symbol: "SOL", signedLots: 100n },
  { symbol: "BTC", signedLots: -100n },
  { symbol: "ETH", signedLots: 0n },
];
const positions = book.map(({ symbol, signedLots }) => teachingPosition(symbol, signedLots));

function scan(collateralAtoms: bigint) {
  const tested: Scenario[] = [];
  const account = { collateralAtoms, positions: book, maintenanceBps: 500n };
  const result = findBreakingPoint(positions, scenario => {
    tested.push(scenario);
    const [outcome] = teachingEvaluator(account, [scenario])([]);
    if (!outcome) throw new Error("Missing teaching scenario outcome");
    return surplusOf(outcome);
  });
  return { result, tested };
}

describe("maintenance breaking point", () => {
  it("tests each whole percent against both sides and passes over exact maintenance", () => {
    const { result, tested } = scan(40_000_000n);
    expect(tested[0]?.shockBpsBySymbol).toEqual({});
    expect(tested.slice(1).map(scenario => scenario.shockBpsBySymbol)).toEqual(
      Array.from({ length: 16 }, (_, i) => ({ SOL: -(i + 1) * 100, BTC: (i + 1) * 100 })),
    );
    expect(result).toMatchObject({ id: "maintenance-breach", shockBpsBySymbol: { SOL: -1600, BTC: 1600 } });
  });

  it("uses current marks when the account is already below maintenance", () => {
    const { result, tested } = scan(9_999_999n);
    expect(tested).toHaveLength(1);
    expect(result).toMatchObject({ id: "already-below", shockBpsBySymbol: {} });
  });

  it("includes the last step and detects a one-atom shortfall there", () => {
    expect(scan(189_999_999n).result).toMatchObject({ id: "maintenance-breach", shockBpsBySymbol: { SOL: -9000, BTC: 9000 } });
  });

  it("reports the tested limit when surplus stays nonnegative through 90%", () => {
    const { result, tested } = scan(190_000_000n);
    expect(tested).toHaveLength(91);
    expect(result).toMatchObject({ id: "adverse-cap", shockBpsBySymbol: { SOL: -9000, BTC: 9000 } });
  });

  it("skips margin simulation when every position is flat", () => {
    const result = findBreakingPoint([teachingPosition("SOL", 0n)], () => { throw new Error("Unexpected margin simulation"); });
    expect(result).toMatchObject({ id: "no-positions", shockBpsBySymbol: {} });
  });
});
