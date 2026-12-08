import { z } from "zod";

const Atoms = z.string().regex(/^-?\d+$/);

const RecordedReceiptSchema = z.object({
  receiptId: z.string().min(1),
  receiptHash: z.string().regex(/^[a-f0-9]{64}$/),
  createdAtMs: z.number().int(),
  plan: z.object({
    comparison: z.object({
      rivorn: z.object({ grossReducedAtoms: Atoms }),
      proRata: z.object({ feasible: z.literal(true), grossReducedAtoms: Atoms }),
      exposurePreservedVsProRataAtoms: Atoms,
      reductionSavedVsProRataBps: z.number().int(),
    }),
  }),
  execution: z.object({
    status: z.string(),
    sourceLabel: z.string(),
    orders: z.array(z.object({
      outcome: z.string(),
      filledLots: Atoms,
      order: z.object({ symbol: z.string().min(1), side: z.enum(["BUY", "SELL"]) }),
    })).min(1),
  }),
});

export interface RecordedResult {
  readonly receiptId: string;
  readonly receiptHash: string;
  readonly createdAtMs: number;
  readonly fills: readonly { symbol: string; side: string; filledLots: string; outcome: string }[];
  readonly rivornCutAtoms: string;
  readonly proRataCutAtoms: string;
  readonly preservedAtoms: string;
  readonly savedBps: number;
  readonly status: string;
  readonly sourceLabel: string;
  readonly filled: number;
  readonly orders: number;
}

export const recordedResult = (input: unknown): RecordedResult => {
  const { receiptId, receiptHash, createdAtMs, plan: { comparison }, execution } = RecordedReceiptSchema.parse(input);
  return {
    receiptId,
    receiptHash,
    createdAtMs,
    fills: execution.orders.map(({ order, filledLots, outcome }) => ({ ...order, filledLots, outcome })),
    rivornCutAtoms: comparison.rivorn.grossReducedAtoms,
    proRataCutAtoms: comparison.proRata.grossReducedAtoms,
    preservedAtoms: comparison.exposurePreservedVsProRataAtoms,
    savedBps: comparison.reductionSavedVsProRataBps,
    status: execution.status,
    sourceLabel: execution.sourceLabel,
    filled: execution.orders.filter(order => order.outcome === "FILLED").length,
    orders: execution.orders.length,
  };
};
