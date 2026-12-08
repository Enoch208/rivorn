import { parseArgs } from "node:util";
import { UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";
import { liveWorkspace } from "../../../apps/web/lib/server/inspect";
import { simulateLivePlan } from "../../../apps/web/lib/server/simulate";
import { SimulationAuthoritySchema, planForSnapshot } from "../src/index";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "min-stress-buffer-atoms": { type: "string" } },
});
const [authority] = z.tuple([SimulationAuthoritySchema]).parse(positionals);
const buffer = UnsignedDecimalString.optional().parse(values["min-stress-buffer-atoms"]);
const { snapshot, policy, scenarios } = await liveWorkspace(authority);
const plan = planForSnapshot({
  snapshot, policy: { ...policy, minStressBufferAtoms: buffer ?? policy.minStressBufferAtoms }, scenarios, createdAtMs: Date.now(),
});
const summary = { authority, planId: plan.id, planStatus: plan.status, planSnapshotSlot: snapshot.source.slot, reasonCodes: plan.reasonCodes };
if (plan.status === "FEASIBLE") {
  const simulation = await simulateLivePlan({ authority, reductions: plan.actions });
  process.stdout.write(JSON.stringify({ ...summary, simulation }, null, 2) + "\n");
  if (simulation.orders.some((order) => order.status === "rejected")) process.exitCode = 2;
} else {
  process.stdout.write(JSON.stringify({ ...summary, simulation: null }, null, 2) + "\n");
  if (plan.status !== "NO_ACTION") process.exitCode = 2;
}
