import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

type CanonicalValue = null | boolean | number | string | CanonicalValue[] | { [key: string]: CanonicalValue };

const normalize = (value: unknown, path: string): CanonicalValue => {
  if (value === null) {
    return null;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError(`non-finite number at ${path}`);
    }
    return value;
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => normalize(item, `${path}[${index}]`));
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return Object.fromEntries(entries.map(([key, item]) => [key, normalize(item, `${path}.${key}`)]));
  }
  throw new TypeError(`unsupported value of type ${typeof value} at ${path}`);
};

export const canonicalJson = (value: unknown): string => JSON.stringify(normalize(value, "$"));

export const sha256Hex = (text: string): string => bytesToHex(sha256(utf8ToBytes(text)));

export const canonicalHash = (value: unknown): string => sha256Hex(canonicalJson(value));
