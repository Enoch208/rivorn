import { MAX_SUPPORTED_POSITIONS, OrderSimulationSchema, SimulationAuthoritySchema, SimulationReductionsSchema } from "@rivorn/phoenix-adapter";
import { DecimalString, UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";

export const SimulationRequestSchema = z.strictObject({
  authority: SimulationAuthoritySchema,
  reductions: SimulationReductionsSchema,
});
export type SimulationRequest = z.infer<typeof SimulationRequestSchema>;

export const SimulationResponseSchema = z.object({
  environment: z.literal("LIVE_READ_ONLY"),
  source: z.literal("Solana mainnet RPC simulateTransaction"),
  transactionMode: z.literal("INDEPENDENT_PER_ORDER"),
  authority: SimulationAuthoritySchema,
  traderAccount: SimulationAuthoritySchema,
  snapshotSlot: UnsignedDecimalString,
  snapshotPositions: z.record(z.string(), DecimalString),
  orders: z.array(OrderSimulationSchema).min(1).max(MAX_SUPPORTED_POSITIONS),
});
export type SimulationResponse = z.infer<typeof SimulationResponseSchema>;
