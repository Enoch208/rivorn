import { compileReductions, planForSnapshot, verifySnapshot } from "@rivorn/phoenix-adapter";
import type { PlanRequestBody, PlanResponse } from "../contracts";
import { PlanResponseSchema } from "../contracts";
import { recoveryLabVenue } from "./workspace";

const VM_NOTE = "Compiled against the local sandbox exchange. Review, then approve to send to Phoenix program binaries in LiteSVM (local).";
const LIVE_NOTE = "Live accounts are read-only. Rivorn does not compile or send transactions for mainnet accounts.";

export const planResponse = async (body: PlanRequestBody): Promise<PlanResponse> => {
  const snapshot = verifySnapshot(body.snapshot);
  const started = performance.now();
  const plan = planForSnapshot({ snapshot, scenarios: body.scenarios, policy: body.policy, createdAtMs: Date.now() });
  const planMs = performance.now() - started;
  const compilable = snapshot.environment === "LOCAL_PHOENIX_VM" && plan.status === "FEASIBLE";
  const orders = compilable
    ? compileReductions(await recoveryLabVenue(), { authority: snapshot.account.authority, traderAccount: snapshot.account.traderAccount }, plan.actions).map(
        (entry) => entry.compiled,
      )
    : [];
  return PlanResponseSchema.parse({ plan, orders, ordersNote: snapshot.environment === "LOCAL_PHOENIX_VM" ? VM_NOTE : LIVE_NOTE, planMs });
};
