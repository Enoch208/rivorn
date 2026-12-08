export const absBig = (value: bigint): bigint => (value < 0n ? -value : value);

export const minBig = (a: bigint, b: bigint): bigint => (a < b ? a : b);

export const maxBig = (a: bigint, b: bigint): bigint => (a > b ? a : b);

export const sumBig = (values: readonly bigint[]): bigint => values.reduce((total, value) => total + value, 0n);

const assertPositiveDivisor = (divisor: bigint): void => {
  if (divisor <= 0n) {
    throw new RangeError(`divisor must be positive, received ${divisor}`);
  }
};

export const floorDiv = (numerator: bigint, divisor: bigint): bigint => {
  assertPositiveDivisor(divisor);
  const quotient = numerator / divisor;
  return numerator % divisor !== 0n && numerator < 0n ? quotient - 1n : quotient;
};

export const ceilDiv = (numerator: bigint, divisor: bigint): bigint => {
  assertPositiveDivisor(divisor);
  const quotient = numerator / divisor;
  return numerator % divisor !== 0n && numerator > 0n ? quotient + 1n : quotient;
};

export const BPS_DENOMINATOR = 10_000n;

export const MICRO_DENOMINATOR = 1_000_000n;

export const applyBpsFloor = (value: bigint, bps: bigint): bigint => floorDiv(value * bps, BPS_DENOMINATOR);

export const applyBpsCeil = (value: bigint, bps: bigint): bigint => ceilDiv(value * bps, BPS_DENOMINATOR);
