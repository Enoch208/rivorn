import { writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { type Authority, buildSubaccountMarginInputsFromSnapshot, createPhoenixClient, getPhoenixProgramAddress, getPhoenixTraderAddress } from "@ellipsis-labs/rise";
import { createSolanaRpc, isAddress, signature } from "@solana/kit";
import { z } from "zod";
import { PHOENIX_API_URL } from "../src/live";

const client = createPhoenixClient({ apiUrl: PHOENIX_API_URL });
const rpc = createSolanaRpc(z.url().parse(process.env.PHOENIX_MAINNET_RPC_URL ?? "https://api.mainnet-beta.solana.com"));
const RecordSchema = z.object({
  authority: z.string().refine(isAddress),
  traderPdaIndex: z.literal(0),
  subaccountIndex: z.literal(0),
  slot: z.number().int().positive(),
  positions: z.array(z.object({ symbol: z.string(), signedBaseLots: z.string().regex(/^-?[1-9]\d*$/) })).min(1),
  foundVia: z.object({ marketFillsUrl: z.url(), signature: z.string(), transactionSlot: z.string(), traderStateUrl: z.url() }),
});
const found = new Map<string, z.infer<typeof RecordSchema>>();
const seen = new Set<string>();
const rank = ({ positions }: z.infer<typeof RecordSchema>) =>
  positions.length === 2 || positions.length === 3 ? 0 : positions.length === 1 ? 1 : positions.length;

try {
  const symbols = process.argv.length > 2 ? z.array(z.string().regex(/^[A-Za-z0-9]+$/)).parse(process.argv.slice(2)) : ["SOL", "BTC", "ETH"];
  const limit = z.coerce.number().int().min(1).max(300).parse(process.env.RIVORN_FILL_SAMPLE ?? 30);
  const selected = z.string().optional().parse(process.env.RIVORN_FILL_SIGNATURES)?.split(",").map(signature);
  const pages = await Promise.all(symbols.map((symbol) => client.api.trades().getMarketFills(symbol, { limit })));
  const fills = pages.flatMap((page) => page.data.filter((fill) => fill.instructionType === "PlaceMarketOrder")
    .filter((fill, index) => selected ? selected.includes(signature(fill.transactionSignature)) : index % Math.ceil(limit / 30) === 0))
    .sort((a, b) => b.timestamp - a.timestamp);
  for (const fill of fills) {
    const sig = signature(fill.transactionSignature);
    if (seen.has(sig)) continue;
    seen.add(sig);
    await setTimeout(1500);
    const tx = await rpc.getTransaction(sig, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 1 }).send();
    if (!tx?.meta || tx.meta.err !== null) continue;
    const keys = tx.transaction.message.accountKeys;
    if (!keys.some((key) => key.pubkey === getPhoenixProgramAddress())) continue;
    for (const { pubkey: authority } of keys.filter((key) => key.signer)) {
      if (found.has(authority)) continue;
      const pda = await getPhoenixTraderAddress(authority as Authority, 0, 0);
      if (!keys.some((key) => key.pubkey === pda)) continue;
      const state = await client.api.traders().getTraderStateSnapshot(authority, { traderPdaIndex: 0 });
      const cross = state.snapshot.subaccounts.find((account) => account.subaccountIndex === 0);
      if (state.authority !== authority || state.traderPdaIndex !== 0 || !cross || BigInt(state.slot) < tx.slot) continue;
      const positions = buildSubaccountMarginInputsFromSnapshot(cross).markets.flatMap(({ symbol, position }) =>
        position && BigInt(position.basePositionLots) !== 0n ? [{ symbol, signedBaseLots: position.basePositionLots }] : []);
      if (!positions.length) continue;
      const record = RecordSchema.parse({
        authority, traderPdaIndex: 0, subaccountIndex: 0, positions, slot: state.slot,
        foundVia: {
          marketFillsUrl: `${PHOENIX_API_URL}/v1/trades/${fill.marketSymbol}/fills?limit=${limit}`,
          signature: sig, transactionSlot: tx.slot.toString(), traderStateUrl: `${PHOENIX_API_URL}/v1/trader/state/${authority}?traderPdaIndex=0`,
        },
      });
      found.set(authority, record);
      const ranked = [...found.values()].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
      await writeFile(new URL("../../../notes/live-accounts.json", import.meta.url), JSON.stringify(ranked, null, 2) + "\n");
      process.stdout.write(`${JSON.stringify(record)}\n`);
    }
    if (found.size >= 4 && [...found.values()].some((entry) => entry.positions.length > 1 && entry.positions.length <= 3)) break;
  }
  if (found.size < 2) throw new Error(`Only ${found.size} matching signers found`);
} finally {
  client.dispose();
}
