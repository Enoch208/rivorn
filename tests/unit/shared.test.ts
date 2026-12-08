import { canonicalHash, canonicalJson, ceilDiv, floorDiv, formatBaseLots, formatPrice, formatUsd, quoteAtomsForLots } from "@rivorn/shared";
import { describe, expect, it } from "vitest";

describe("canonical hashing", () => {
  it("sorts keys at every depth and serializes bigint as decimal strings", () => {
    expect(canonicalJson({ b: 2n, a: { d: 1, c: [3n, "x"] } })).toBe('{"a":{"c":["3","x"],"d":1},"b":"2"}');
    expect(canonicalHash({ x: 1, y: 2 })).toBe(canonicalHash({ y: 2, x: 1 }));
  });

  it("refuses values that have no canonical form", () => {
    expect(() => canonicalJson({ value: Number.NaN })).toThrow(/non-finite/);
    expect(() => canonicalJson({ value: () => 1 })).toThrow(/unsupported/);
  });
});

describe("integer division", () => {
  it("floors and ceils toward the correct infinity for signed numerators", () => {
    expect(floorDiv(-7n, 2n)).toBe(-4n);
    expect(floorDiv(7n, 2n)).toBe(3n);
    expect(ceilDiv(7n, 2n)).toBe(4n);
    expect(ceilDiv(-7n, 2n)).toBe(-3n);
    expect(() => floorDiv(1n, 0n)).toThrow(RangeError);
  });

  it("keeps notional exact beyond 64-bit range", () => {
    const lots = 9_000_000_000_000_000n;
    const notional = quoteAtomsForLots(lots, 9_000_000_000n, { tickSize: 100n, baseLotDecimals: 2 });
    expect(notional).toBe(8_100_000_000_000_000_000_000_000_000n);
    expect(notional > 2n ** 64n).toBe(true);
  });
});

describe("display formatting", () => {
  it("formats quote atoms as USD with sign and grouping", () => {
    expect(formatUsd(1_234_567_890n)).toBe("$1,234.57");
    expect(formatUsd(-452_000_000n)).toBe("-$452.00");
    expect(formatUsd(151_000_000n, { signed: true })).toBe("+$151.00");
    expect(formatUsd(4_000n)).toBe("$0.00");
  });

  it("formats lots and tick prices from market scale", () => {
    expect(formatBaseLots(17_050n, { tickSize: 100n, baseLotDecimals: 2 })).toBe("170.5");
    expect(formatBaseLots(-700n, { tickSize: 100n, baseLotDecimals: 4 })).toBe("-0.07");
    expect(formatPrice(5_908n, { tickSize: 100n, baseLotDecimals: 2 })).toBe("$59.08");
  });
});
