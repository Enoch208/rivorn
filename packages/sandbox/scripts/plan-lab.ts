import { planForSnapshot } from "@rivorn/phoenix-adapter";
import { formatUsd } from "@rivorn/shared";
import { buildFixtureExchange, loadCapture, loadRecoveryLab, snapshotFromVm, verifiedProgramPaths } from "../src/index";

const started = performance.now();
const labArg = process.argv.find((arg) => arg.startsWith("--lab="));
const lab = labArg ? loadRecoveryLab(labArg.slice("--lab=".length)) : loadRecoveryLab();
const exchange = await buildFixtureExchange(loadCapture(), lab, verifiedProgramPaths());
const built = performance.now();
const snapshot = await snapshotFromVm(exchange);
const locked = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
const policy = { ...lab.policy, lockedSymbols: locked };
const plan = planForSnapshot({ snapshot, scenarios: lab.scenarios, policy, createdAtMs: Date.now() });
const planned = performance.now();
const line = (text: string) => process.stdout.write(`${text}\n`);
line(`snapshot ${snapshot.snapshotHash} slot ${snapshot.source.slot}`);
line(`build ${(built - started).toFixed(0)} ms, snapshot+plan ${(planned - built).toFixed(0)} ms`);
line(`locked ${locked.join(",") || "none"}`);
line(`status ${plan.status} reasons ${plan.reasonCodes.join(",")}`);
for (const result of plan.before) line(`before ${result.scenarioId} surplus ${formatUsd(BigInt(result.maintenanceSurplusAtoms))} tier ${result.riskTier}`);
for (const action of plan.actions) line(`action ${action.side} ${action.symbol} ${action.baseLots} lots limit ${action.priceLimitTicks} notional ${formatUsd(BigInt(action.notionalAtMarkAtoms))}`);
for (const result of plan.projectedAfter) line(`after ${result.scenarioId} surplus ${formatUsd(BigInt(result.maintenanceSurplusAtoms))}`);
const comparison = plan.comparison;
if (comparison) {
  line(`rivorn reduced ${comparison.rivorn ? formatUsd(BigInt(comparison.rivorn.grossReducedAtoms)) : "none"}`);
  line(`pro-rata ${comparison.proRata.feasible ? "feasible" : "infeasible"} trim ${comparison.proRata.trimBps} reduced ${formatUsd(BigInt(comparison.proRata.grossReducedAtoms))}`);
  line(`full close reduced ${formatUsd(BigInt(comparison.fullClose.grossReducedAtoms))}`);
  line(`preserved vs pro-rata ${comparison.exposurePreservedVsProRataAtoms} note ${comparison.note}`);
}
line(`search ${JSON.stringify(plan.search)}`);
