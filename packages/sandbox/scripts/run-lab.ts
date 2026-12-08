import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { planForSnapshot } from "@rivorn/phoenix-adapter";
import { MarketConditionSchema, buildReceipt } from "@rivorn/receipts";
import { canonicalJson, canonicalHash, formatUsd } from "@rivorn/shared";
import { REPO_ROOT, buildFixtureExchange, executePlan, loadCapture, loadRecoveryLab, snapshotFromVm, verifiedProgramPaths } from "../src/index";

const condition = MarketConditionSchema.parse(process.argv.find((arg) => arg.startsWith("--market="))?.slice("--market=".length) ?? "AS_PLANNED");
const output = process.argv.find((arg) => arg.startsWith("--out="))?.slice("--out=".length) ?? resolve(REPO_ROOT, "receipts/demo-receipt.json");
const capture = loadCapture();
const lab = loadRecoveryLab();
const programs = verifiedProgramPaths();
const environment = { capture, lab, programs };
const snapshot = await snapshotFromVm(await buildFixtureExchange(capture, lab, programs));
const createdAtMs = Date.now();
const plan = planForSnapshot({ snapshot, scenarios: lab.scenarios, policy: lab.policy, createdAtMs });
const execution = await executePlan({ snapshot, scenarios: lab.scenarios, policy: lab.policy, plan, marketCondition: condition, nowMs: Date.now() }, environment);
const receipt = buildReceipt({
  captureHash: canonicalHash(capture),
  labHash: canonicalHash(lab),
  programs: programs.manifest.programs.map((program) => ({ file: program.file, programId: program.programId, sha256: program.sha256 })),
  policy: lab.policy,
  scenarios: lab.scenarios,
  plan,
  execution,
  createdAtMs: Date.now(),
});
mkdirSync(resolve(output, ".."), { recursive: true });
writeFileSync(output, `${JSON.stringify(JSON.parse(canonicalJson(receipt)), null, 2)}\n`);
const line = (text: string) => process.stdout.write(`${text}\n`);
line(`plan ${plan.id} ${plan.status}; execution ${execution.status} [${execution.reasonCodes.join(", ")}]`);
if (execution.marketConditionNote) line(execution.marketConditionNote);
for (const order of execution.orders) {
  line(`order ${order.order.index + 1} ${order.order.side} ${order.order.symbol}: ${order.outcome} filled ${order.filledLots} lots avg ${order.averagePriceTicks ?? "-"} (expected ${order.expectedFillPriceTicks}) fee ${order.takerFeeAtoms} (expected ${order.expectedFeeAtoms}) position ${order.positionBeforeLots} -> ${order.positionAfterLots}${order.errorName ? ` ${order.errorName}` : ""}`);
}
for (const [index, result] of execution.observedAfter.entries()) {
  const projected = plan.projectedAfter[index];
  line(`${result.scenarioId}: projected ${projected ? formatUsd(BigInt(projected.maintenanceSurplusAtoms)) : "-"} observed ${formatUsd(BigInt(result.maintenanceSurplusAtoms))} meets ${result.meetsPolicy}`);
}
line(`timings ${JSON.stringify(execution.timings)}`);
line(`receipt ${receipt.receiptId} -> ${output}`);
