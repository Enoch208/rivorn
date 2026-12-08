import { buildFixtureExchange, snapshotFromVm, venueOf } from "@rivorn/sandbox";
import type { Venue } from "@rivorn/phoenix-adapter";
import type { WorkspaceResponse } from "../contracts";
import { WorkspaceResponseSchema } from "../contracts";
import { pinnedProgramRefs, sandboxEnvironment } from "./environment";
import { currentMarginView, positionViews } from "./positions";

let labVenue: Promise<Venue> | null = null;

export const recoveryLabVenue = (): Promise<Venue> => {
  if (!labVenue) {
    const environment = sandboxEnvironment();
    labVenue = buildFixtureExchange(environment.capture, environment.lab, environment.programs).then(async (exchange) =>
      venueOf(exchange, await exchange.ctx.metadata()),
    );
    labVenue.catch(() => {
      labVenue = null;
    });
  }
  return labVenue;
};

export const recoveryLabWorkspace = async (): Promise<WorkspaceResponse> => {
  const started = performance.now();
  const environment = sandboxEnvironment();
  const exchange = await buildFixtureExchange(environment.capture, environment.lab, environment.programs);
  const snapshot = await snapshotFromVm(exchange);
  if (!labVenue) {
    labVenue = exchange.ctx.metadata().then((metadata) => venueOf(exchange, metadata));
  }
  return WorkspaceResponseSchema.parse({
    mode: "RECOVERY_LAB",
    label: environment.lab.label,
    snapshot,
    positions: positionViews(snapshot),
    current: currentMarginView(snapshot),
    scenarios: environment.lab.scenarios,
    policy: environment.lab.policy,
    executable: true,
    executionNote: "Orders execute against Phoenix program binaries in LiteSVM (local) with fixture actors. Nothing is sent to mainnet.",
    programs: pinnedProgramRefs(environment),
    buildMs: performance.now() - started,
  });
};
