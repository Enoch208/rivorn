import {
  buildSetComputeUnitLimitIx, createPhoenixClient, decodeActiveTraderBuffer, decodeGlobalTraderIndex, decodeTrader,
  type Authority, estimateOrderComputeUnitLimit, getPhoenixLogAuthorityAddress, getPhoenixProgramAddress,
  getPhoenixTraderAddress, parseTransactionError,
} from "@ellipsis-labs/rise";
import { OrderSideSchema, PositionSchema, ReductionSchema, Symbol, type Reduction, validateReductions } from "@rivorn/risk-core";
import { DecimalString, UnsignedDecimalString } from "@rivorn/shared";
import {
  type GetLatestBlockhashApi, type Instruction, type Rpc, type SimulateTransactionApi, address, appendTransactionMessageInstructions,
  compileTransaction, createSolanaRpc, createTransactionMessage, getBase64EncodedWireTransaction, isAddress,
  setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash,
} from "@solana/kit";
import { z } from "zod";
import { compileReductions } from "./compiled";
import { PHOENIX_API_URL } from "./live";
import { CROSS_MARGIN_SUBACCOUNT_INDEX, LIVE_TRADER_PDA_INDEX } from "./live-account";
import { type TraderRef, VenueSchema } from "./orders";
import { MAX_SUPPORTED_POSITIONS } from "./support";

export const SimulationAuthoritySchema = z.string().refine(isAddress, "Expected a Solana address");
const Trader = z.object({
  authority: SimulationAuthoritySchema, traderAccount: SimulationAuthoritySchema,
  slot: z.uint64(), positions: z.array(PositionSchema).min(1).max(MAX_SUPPORTED_POSITIONS),
});
export class InvalidLiveReduction extends Error {}
const maxU64 = ((1n << 64n) - 1n).toString();
const OrderQuantity = z.string().regex(/^[1-9]\d{0,19}$/).refine((s) => s.length < maxU64.length || s <= maxU64, "Exceeds u64");
const Action = ReductionSchema.extend({ baseLots: OrderQuantity, priceLimitTicks: OrderQuantity, minimumFillLots: OrderQuantity })
  .strict().refine((r) => r.baseLots === r.minimumFillLots, "Minimum fill must equal the order size");
export const SimulationReductionsSchema = z.array(Action).min(1).max(MAX_SUPPORTED_POSITIONS)
  .refine((rs) => new Set(rs.map((r) => r.symbol)).size === rs.length, "Expected one reduction per market");

const LiveVenueSchema = VenueSchema.extend({
  programId: z.literal(getPhoenixProgramAddress()),
  slot: z.uint64(),
  activeMarketCount: z.int().nonnegative(),
  symbolsByAsset: z.record(z.string(), z.string().min(1)),
});
type LiveVenue = z.infer<typeof LiveVenueSchema>;
type PostStateVenue = Pick<LiveVenue, "globalTraderIndex" | "activeTraderBuffer" | "symbolsByAsset">;

export const readSimulationVenue = async (): Promise<LiveVenue> => {
  const client = createPhoenixClient({ apiUrl: PHOENIX_API_URL });
  try {
    const { exchange, markets, slot } = await client.api.exchange().getSnapshot();
    return LiveVenueSchema.parse({
      ...exchange, slot, logAuthority: await getPhoenixLogAuthorityAddress(),
      activeMarketCount: markets.filter((market) => market.marketStatus === "active").length,
      markets: Object.fromEntries(markets.map((m) => [m.symbol, { orderbook: m.marketPubkey, splineCollection: m.splinePubkey }])),
      symbolsByAsset: Object.fromEntries(markets.map((m) => [m.assetId, m.symbol])),
    });
  } finally {
    client.dispose();
  }
};

type SimulationRpc = Rpc<GetLatestBlockhashApi & SimulateTransactionApi>;
export const mainnetSimulationRpc = (): SimulationRpc =>
  createSolanaRpc(z.url().parse(process.env.PHOENIX_MAINNET_RPC_URL ?? "https://api.mainnet-beta.solana.com"));

const Index = z.union([z.uint32(), z.bigint().min(0n).max(0xffffffffn).transform(Number)]);
const TransactionError = z.union([
  z.string().min(1),
  z.object({ InstructionError: z.tuple([Index, z.union([z.string(), z.object({ Custom: Index })])]) }),
  z.object({ DuplicateInstruction: Index }),
  z.object({ InsufficientFundsForRent: z.object({ account_index: Index }) }),
  z.object({ ProgramExecutionTemporarilyRestricted: z.object({ account_index: Index }) }),
]);
const RpcResult = z.object({
  context: z.object({ slot: z.uint64() }),
  value: z.object({
    err: TransactionError.nullable(), logs: z.array(z.string()).nullable(), unitsConsumed: z.uint64().optional(), accounts: z.unknown().optional(),
  }),
});
const PostPositions = z.record(z.string(), DecimalString);
const PostState = z.discriminatedUnion("source", [
  z.object({ source: z.enum(["traderAccount", "activeTraderBuffer"]), positions: PostPositions }),
  z.object({ source: z.literal("unavailable"), reason: z.string().min(1) }),
]);
const OrderEvidence = z.object({
  symbol: Symbol, side: OrderSideSchema, baseLots: OrderQuantity, priceLimitTicks: OrderQuantity,
  slot: UnsignedDecimalString, computeUnits: UnsignedDecimalString.nullable(), logs: z.array(z.string().max(256)).max(8),
});
export const OrderSimulationSchema = z.discriminatedUnion("status", [
  OrderEvidence.extend({ status: z.literal("accepted"), error: z.null(), postState: PostState }),
  OrderEvidence.extend({ status: z.literal("rejected"), error: TransactionError, programErrorName: z.string().nullable(), postState: z.null() }),
]);
type OrderSimulation = z.infer<typeof OrderSimulationSchema>;

const Account = z.object({ owner: z.literal(getPhoenixProgramAddress()), data: z.tuple([z.base64(), z.literal("base64")]) });
const decodePostState = (raw: unknown, venue: PostStateVenue, trader: TraderRef, symbol: string): z.infer<typeof PostState> => {
  try {
    const split = 1 + venue.globalTraderIndex.length;
    const accounts = z.array(Account.nullable()).length(split + venue.activeTraderBuffer.length).parse(raw);
    const buffers = accounts.map((item) => {
      if (!item) throw new Error("RPC omitted a requested Phoenix account");
      return Buffer.from(item.data[0], "base64");
    });
    const [bytes] = buffers;
    if (!bytes) throw new Error("RPC omitted the trader account");
    const decoded = decodeTrader(bytes);
    if (decoded.key !== trader.traderAccount || decoded.authority !== trader.authority) throw new Error("Trader identity mismatch");
    const node = decodeGlobalTraderIndex(buffers.slice(1, split)).entries.find((entry) => entry.trader === decoded.key);
    const entries = node
      ? decodeActiveTraderBuffer(buffers.slice(split)).entries.flatMap(({ id, value }) => id.traderId === node.nodeIndex && value.kind === "position"
        ? [[id.assetId, value.value.position.baseLotPosition] as const] : [])
      : decoded.positions.entries.map(({ key, value }) => [key, value.baseLotPosition] as const);
    const positions: Record<string, string> = { [symbol]: "0" };
    for (const [asset, lots] of entries) {
      const market = venue.symbolsByAsset[asset.toString()];
      if (!market) throw new Error(`No Phoenix symbol for asset ${asset}`);
      positions[market] = lots.toString();
    }
    return { source: node ? "activeTraderBuffer" : "traderAccount", positions };
  } catch (error) {
    return { source: "unavailable", reason: error instanceof Error ? error.message : String(error) };
  }
};

export const parseOrderSimulation = (
  raw: unknown, venue: PostStateVenue, trader: TraderRef, action: Reduction, instructions: readonly Instruction[],
): OrderSimulation => {
  const { context, value } = RpcResult.parse(raw);
  const logs = value.logs ?? [];
  const excerpt = logs.length > 8 ? [...logs.slice(0, 4), ...logs.slice(-4)] : logs;
  const evidence = {
    symbol: action.symbol, side: action.side, baseLots: action.baseLots, priceLimitTicks: action.priceLimitTicks,
    slot: context.slot.toString(), computeUnits: value.unitsConsumed?.toString() ?? null, logs: excerpt.map((line) => line.slice(0, 256)),
  };
  if (value.err === null) {
    const postState = decodePostState(value.accounts, venue, trader, action.symbol);
    return OrderSimulationSchema.parse({ ...evidence, status: "accepted", error: null, postState });
  }
  let programErrorName: string | null = null;
  if (typeof value.err === "object" && "InstructionError" in value.err) {
    const [index, reason] = value.err.InstructionError;
    if (typeof reason === "object") {
      const failure = parseTransactionError({ error: { InstructionError: [index, reason] }, logs, instructions });
      programErrorName = failure?.failure?.errorName ?? null;
    }
  }
  return OrderSimulationSchema.parse({ ...evidence, status: "rejected", error: value.err, programErrorName, postState: null });
};

export const simulateReductions = async (
  liveVenue: LiveVenue, ref: z.input<typeof Trader>, reductions: readonly Reduction[], rpc: SimulationRpc,
): Promise<OrderSimulation[]> => {
  const venue = LiveVenueSchema.parse(liveVenue);
  const trader = Trader.parse(ref);
  const pda = await getPhoenixTraderAddress(address(trader.authority) as Authority, LIVE_TRADER_PDA_INDEX, CROSS_MARGIN_SUBACCOUNT_INDEX);
  if (pda.toString() !== trader.traderAccount) throw new InvalidLiveReduction("Unexpected cross-margin trader PDA");
  const actions = SimulationReductionsSchema.parse(reductions);
  const issues = validateReductions(actions, trader.positions).flatMap((check) => check.issues.map((issue) => `${check.symbol}: ${issue}`));
  if (issues.length) throw new InvalidLiveReduction(issues.join(", "));
  const orders = compileReductions(venue, trader, actions);
  if (orders.some(({ compiled }) => !compiled.inspectionPassed)) throw new Error("Phoenix order failed instruction inspection");
  const budget = estimateOrderComputeUnitLimit({ activeMarketCount: venue.activeMarketCount, positionCount: trader.positions.length });
  const minContextSlot = venue.slot > trader.slot ? venue.slot : trader.slot;
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
  const payer = setTransactionMessageFeePayer(address(trader.authority), createTransactionMessage({ version: 0 }));
  const message = setTransactionMessageLifetimeUsingBlockhash(blockhash, payer);
  const addresses = [trader.traderAccount, ...venue.globalTraderIndex, ...venue.activeTraderBuffer].map((key) => address(key));
  const results: OrderSimulation[] = [];
  for (const { compiled, instruction } of orders) {
    const action = actions[compiled.index];
    if (!action) throw new Error(`Missing reduction for instruction ${compiled.index}`);
    const instructions = [buildSetComputeUnitLimitIx(budget), instruction];
    const tx = compileTransaction(appendTransactionMessageInstructions(instructions, message));
    const result = await rpc.simulateTransaction(getBase64EncodedWireTransaction(tx), {
      encoding: "base64", commitment: "confirmed", sigVerify: false, replaceRecentBlockhash: true, minContextSlot,
      accounts: { encoding: "base64", addresses },
    }).send();
    results.push(parseOrderSimulation(result, venue, trader, action, instructions));
  }
  return results;
};
