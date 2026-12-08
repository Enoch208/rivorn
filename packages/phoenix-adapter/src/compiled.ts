import type { PlaceMarketOrderIx } from "@ellipsis-labs/rise";
import { AccountRole } from "@solana/kit";
import { OrderSideSchema, type Reduction, Symbol } from "@rivorn/risk-core";
import { UnsignedDecimalString, canonicalHash } from "@rivorn/shared";
import { z } from "zod";
import { inspectReduceOnlyOrder } from "./inspect";
import { type TraderRef, type Venue, buildReduceOnlyOrder } from "./orders";

export const InspectionCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  passed: z.boolean(),
  detail: z.string(),
});

export const AccountMetaSchema = z.object({
  address: z.string(),
  signer: z.boolean(),
  writable: z.boolean(),
});

export const CompiledOrderSchema = z.object({
  index: z.number().int().min(0),
  symbol: Symbol,
  side: OrderSideSchema,
  programId: z.string(),
  instruction: z.literal("PlaceMarketOrder"),
  accounts: z.array(AccountMetaSchema),
  dataHex: z.string().regex(/^[0-9a-f]*$/),
  instructionHash: z.string().regex(/^[0-9a-f]{64}$/),
  clientOrderId: UnsignedDecimalString,
  inspection: z.array(InspectionCheckSchema),
  inspectionPassed: z.boolean(),
});
export type CompiledOrder = z.infer<typeof CompiledOrderSchema>;

export interface CompiledInstruction {
  readonly instruction: PlaceMarketOrderIx;
  readonly compiled: CompiledOrder;
}

const signerRoles = new Set([AccountRole.READONLY_SIGNER, AccountRole.WRITABLE_SIGNER]);
const writableRoles = new Set([AccountRole.WRITABLE, AccountRole.WRITABLE_SIGNER]);

const toHex = (bytes: ArrayLike<number>): string => Buffer.from(Uint8Array.from(bytes)).toString("hex");

export const compileReductions = (venue: Venue, trader: TraderRef, actions: readonly Reduction[]): CompiledInstruction[] =>
  actions.map((action, index) => {
    const clientOrderId = BigInt(index + 1);
    const instruction = buildReduceOnlyOrder(venue, trader, action, clientOrderId);
    const accounts = instruction.accounts.map((meta) => ({
      address: String(meta.address),
      signer: signerRoles.has(meta.role),
      writable: writableRoles.has(meta.role),
    }));
    const programId = String(instruction.programAddress);
    const dataHex = toHex(instruction.data);
    const inspection = inspectReduceOnlyOrder(instruction, venue, trader, action);
    return {
      instruction,
      compiled: CompiledOrderSchema.parse({
        index,
        symbol: action.symbol,
        side: action.side,
        programId,
        instruction: "PlaceMarketOrder",
        accounts,
        dataHex,
        instructionHash: canonicalHash({ programId, accounts, dataHex }),
        clientOrderId: clientOrderId.toString(),
        inspection,
        inspectionPassed: inspection.every((check) => check.passed),
      }),
    };
  });
