import { validateReduction } from "@rivorn/risk-core";
import { describe, expect, it } from "vitest";
import { teachingPosition } from "../support/teaching-model";

const reduction = (overrides: Partial<Parameters<typeof validateReduction>[0]> = {}) => ({
  symbol: "SOL",
  side: "SELL" as const,
  baseLots: "4500",
  priceLimitTicks: "990000",
  reduceOnly: true as const,
  minimumFillLots: "4500",
  expectedFillPriceTicks: "1000000",
  worstLevelPriceTicks: "1000000",
  notionalAtMarkAtoms: "4500000000",
  feeAtoms: "9000000",
  costAtoms: "9000000",
  ...overrides,
});

describe("reduction validation against fresh positions", () => {
  it("accepts a reduce-only sell no larger than the long", () => {
    expect(validateReduction(reduction(), [teachingPosition("SOL", 10_000n)]).issues).toEqual([]);
  });

  it("rejects a side that would add to the position", () => {
    expect(validateReduction(reduction({ side: "BUY" }), [teachingPosition("SOL", 10_000n)]).issues).toContain("SIDE_WOULD_INCREASE_EXPOSURE");
  });

  it("rejects a size larger than the fresh position, which would reverse it", () => {
    expect(validateReduction(reduction(), [teachingPosition("SOL", 4_000n)]).issues).toContain("SIZE_EXCEEDS_POSITION");
  });

  it("rejects orders for flat or missing positions", () => {
    expect(validateReduction(reduction(), [teachingPosition("SOL", 0n)]).issues).toContain("POSITION_FLAT");
    expect(validateReduction(reduction(), []).issues).toContain("POSITION_MISSING");
  });
});
