import { z } from "zod";

export const DecimalString = z.string().regex(/^-?(0|[1-9]\d*)$/, "expected an integer decimal string");

export const UnsignedDecimalString = z.string().regex(/^(0|[1-9]\d*)$/, "expected an unsigned integer decimal string");

export const Bps = z.number().int().min(-10_000).max(10_000);

export const UnsignedBps = z.number().int().min(0).max(10_000);

export const toBig = (value: string): bigint => BigInt(DecimalString.parse(value));

export const fromBig = (value: bigint): string => value.toString();
