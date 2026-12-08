import { absBig } from "./bigint";
import { type PriceScale, lotsPerUnit, priceAtomsPerUnit } from "./units";

const QUOTE_DECIMALS = 6;

const groupThousands = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const fixedFromAtoms = (atoms: bigint, decimals: number, shown: number): string => {
  const negative = atoms < 0n;
  const scale = 10n ** BigInt(decimals - shown);
  const rounded = (absBig(atoms) + scale / 2n) / scale;
  const text = rounded.toString().padStart(shown + 1, "0");
  const whole = shown === 0 ? text : text.slice(0, -shown);
  const fraction = shown === 0 ? "" : `.${text.slice(-shown)}`;
  const isZero = rounded === 0n;
  return `${negative && !isZero ? "-" : ""}${groupThousands(whole)}${fraction}`;
};

export const formatUsd = (quoteAtoms: bigint, options: { cents?: boolean; signed?: boolean } = {}): string => {
  const shown = options.cents === false ? 0 : 2;
  const body = fixedFromAtoms(absBig(quoteAtoms), QUOTE_DECIMALS, shown);
  const sign = quoteAtoms < 0n && body.replace(/[0.,]/g, "") !== "" ? "-" : options.signed && quoteAtoms > 0n ? "+" : "";
  return `${sign}$${body}`;
};

export const formatBaseLots = (lots: bigint, scale: PriceScale): string => {
  const decimals = scale.baseLotDecimals;
  const per = lotsPerUnit(scale);
  const negative = lots < 0n;
  const whole = absBig(lots) / per;
  const fraction = (absBig(lots) % per).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${groupThousands(whole.toString())}${fraction ? `.${fraction}` : ""}`;
};

export const formatPrice = (priceTicks: bigint, scale: PriceScale): string => {
  const atoms = priceAtomsPerUnit(priceTicks, scale);
  const shown = atoms % 10_000n === 0n ? 2 : atoms % 1_000n === 0n ? 3 : 4;
  return `$${fixedFromAtoms(atoms, QUOTE_DECIMALS, shown)}`;
};

export const formatBps = (bps: number | bigint, options: { signed?: boolean } = {}): string => {
  const value = Number(bps) / 100;
  const sign = options.signed && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(Number.isInteger(value) ? 0 : 2)}%`;
};
