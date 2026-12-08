import { unsupportedReasons } from "@rivorn/phoenix-adapter";
import { InspectRequestSchema } from "./contracts";
import { liveWorkspace } from "./server/inspect";
import { ApiFailure } from "./server/respond";

export const LIVE_EXAMPLES = InspectRequestSchema.array().nonempty().parse([
  { authority: "EfMwzsjP6RgvpzRB6ZN1ZWBDSLHCKm6DUgPiF3vESKne" },
  { authority: "DLwkVqaTFqsWFqA3m2ptuMFibTcyx54AzKuF2P1gGcr7" },
]);

export async function selectLiveExample(readWorkspace = liveWorkspace) {
  const failures: string[] = [];
  const unsupported: string[] = [];
  for (const { authority } of LIVE_EXAMPLES) {
    try {
      const workspace = await readWorkspace(authority);
      if (!workspace.positions.length) continue;
      const reasons = unsupportedReasons(workspace.snapshot);
      if (!reasons.length) return workspace;
      unsupported.push(`${authority}: ${reasons.join(", ")}`);
    } catch (error) {
      if (error instanceof ApiFailure && ["ACCOUNT_NOT_FOUND", "NO_CROSS_MARGIN_SUBACCOUNT"].includes(error.code)) continue;
      failures.push(`${authority}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failures.length) throw new ApiFailure(502, "EXAMPLE_READ_FAILED", `Could not verify a live example. ${failures.join(" · ")}`);
  if (unsupported.length) throw new ApiFailure(422, "UNSUPPORTED_EXAMPLES", `The open example positions are outside the planner’s supported accounts. ${unsupported.join(" · ")}`);
  throw new ApiFailure(404, "NO_OPEN_POSITIONS", "Neither example account currently has open cross-margin positions.");
}
