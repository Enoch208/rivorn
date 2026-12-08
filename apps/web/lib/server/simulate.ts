import {
  InvalidLiveReduction, MAX_LIVE_DATA_AGE_MS, freshnessIssue, mainnetSimulationRpc, positionsOf,
  readSimulationVenue, simulateReductions, unsupportedReasons,
} from "@rivorn/phoenix-adapter";
import { type SimulationRequest, type SimulationResponse, SimulationResponseSchema } from "../simulation-contract";
import { liveWorkspace } from "./inspect";
import { ApiFailure } from "./respond";

export const simulateLivePlan = async ({ authority, reductions }: SimulationRequest): Promise<SimulationResponse> => {
  const { snapshot } = await liveWorkspace(authority);
  const reasons = unsupportedReasons(snapshot);
  if (reasons.length) throw new ApiFailure(422, "UNSUPPORTED_ACCOUNT", reasons.join(", "));
  const stale = freshnessIssue(snapshot, Date.now(), MAX_LIVE_DATA_AGE_MS);
  if (stale) throw new ApiFailure(409, "STALE_DATA", stale);
  if (snapshot.source.slot === null) throw new ApiFailure(502, "MISSING_SLOT", "Phoenix omitted the trader snapshot slot");
  const trader = { ...snapshot.account, positions: positionsOf(snapshot), slot: BigInt(snapshot.source.slot) };
  try {
    const venue = await readSimulationVenue();
    const orders = await simulateReductions(venue, trader, reductions, mainnetSimulationRpc());
    return SimulationResponseSchema.parse({
      environment: "LIVE_READ_ONLY", source: "Solana mainnet RPC simulateTransaction", transactionMode: "INDEPENDENT_PER_ORDER",
      authority, traderAccount: trader.traderAccount, snapshotSlot: trader.slot.toString(),
      snapshotPositions: Object.fromEntries(trader.positions.map((p) => [p.symbol, p.signedBaseLots])), orders,
    });
  } catch (error) {
    if (error instanceof InvalidLiveReduction) throw new ApiFailure(422, "INVALID_REDUCTION", error.message);
    throw new ApiFailure(502, "SIMULATION_UNAVAILABLE", error instanceof Error ? error.message : String(error));
  }
};
