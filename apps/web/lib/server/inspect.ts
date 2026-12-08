import { LiveAccountError, type Snapshot, inspectLiveAccount, positionsOf } from "@rivorn/phoenix-adapter";
import type { Policy, Scenario } from "@rivorn/risk-core";
import type { WorkspaceResponse } from "../contracts";
import { WorkspaceResponseSchema } from "../contracts";
import { currentMarginView, positionViews } from "./positions";
import { ApiFailure } from "./respond";

const STATUS_BY_CODE = { INVALID_AUTHORITY: 400, ACCOUNT_NOT_FOUND: 404, NO_CROSS_MARGIN_SUBACCOUNT: 422, UPSTREAM_ERROR: 502 } as const;

const LIVE_POLICY: Policy = {
  minStressBufferAtoms: "0",
  maxGrossReductionBps: 10_000,
  maxSlippageBps: 100,
  maxExecutionCostAtoms: "1000000000",
  lockedSymbols: [],
};

const defaultScenarios = (snapshot: Snapshot): Scenario[] => {
  const symbols = positionsOf(snapshot).map((position) => position.symbol);
  const shock = (bps: number) => Object.fromEntries(symbols.map((symbol) => [symbol, bps]));
  return [
    { id: "down-10", label: "Every held market -10%", shockBpsBySymbol: shock(-1_000) },
    { id: "up-10", label: "Every held market +10%", shockBpsBySymbol: shock(1_000) },
  ];
};

export const liveWorkspace = async (authority: string): Promise<WorkspaceResponse> => {
  const started = performance.now();
  const snapshot = await inspectLiveAccount(authority).catch((error: unknown) => {
    if (error instanceof LiveAccountError) {
      throw new ApiFailure(STATUS_BY_CODE[error.code], error.code, error.message);
    }
    throw error;
  });
  return WorkspaceResponseSchema.parse({
    mode: "LIVE_READ_ONLY",
    label: `Phoenix account ${authority.slice(0, 4)}…${authority.slice(-4)}`,
    snapshot,
    positions: positionViews(snapshot),
    current: currentMarginView(snapshot),
    scenarios: defaultScenarios(snapshot),
    policy: LIVE_POLICY,
    executable: false,
    executionNote: "Live accounts are read-only. Rivorn plans against the live snapshot but never compiles, signs or sends a mainnet transaction; execution runs only in the recovery lab.",
    programs: [],
    buildMs: performance.now() - started,
  });
};
