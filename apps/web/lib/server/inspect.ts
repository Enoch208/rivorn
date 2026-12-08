import { LiveAccountError, inspectLiveAccount } from "@rivorn/phoenix-adapter";
import type { Policy } from "@rivorn/risk-core";
import type { WorkspaceResponse } from "../contracts";
import { WorkspaceResponseSchema } from "../contracts";
import { liveStressScenario } from "./live-stress";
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
    scenarios: [liveStressScenario(snapshot)],
    policy: LIVE_POLICY,
    executable: false,
    executionNote: "Mainnet is read-only. Order execution is available in the recovery lab.",
    programs: [],
    buildMs: performance.now() - started,
  });
};
