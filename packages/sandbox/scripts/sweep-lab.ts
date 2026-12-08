import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { planForSnapshot } from "@rivorn/phoenix-adapter";
import { formatUsd } from "@rivorn/shared";
import { REPO_ROOT, buildFixtureExchange, loadCapture, loadRecoveryLab, snapshotFromVm, verifiedProgramPaths } from "../src/index";

const ATOMS_PER_USD = 1_000_000n;
const BUFFERS_USD = [0n, 500n, 1000n, 1500n, 2000n, 2500n, 3000n, 3500n, 4000n];
const LOCK_SETS: string[][] = [[], ["SOL"], ["BTC"], ["ETH"]];
const lab = loadRecoveryLab();
const snapshot = await snapshotFromVm(await buildFixtureExchange(loadCapture(), lab, verifiedProgramPaths()));
const usd = (atoms: string | null | undefined) => (atoms === null || atoms === undefined ? "-" : formatUsd(BigInt(atoms)));
const rows = LOCK_SETS.flatMap((lockedSymbols) => BUFFERS_USD.map((buffer) => {
  const policy = { ...lab.policy, lockedSymbols, minStressBufferAtoms: (buffer * ATOMS_PER_USD).toString() };
  const plan = planForSnapshot({ snapshot, scenarios: lab.scenarios, policy, createdAtMs: Date.now() });
  const comparison = plan.comparison;
  return {
    bufferUsd: buffer.toString(),
    locked: lockedSymbols,
    status: plan.status,
    rivornReducedAtoms: comparison?.rivorn?.grossReducedAtoms ?? null,
    proRataFeasible: comparison?.proRata.feasible ?? null,
    proRataReducedAtoms: comparison?.proRata.feasible ? comparison.proRata.grossReducedAtoms : null,
    preservedVsProRataAtoms: comparison?.exposurePreservedVsProRataAtoms ?? null,
    savedVsProRataBps: comparison?.reductionSavedVsProRataBps ?? null,
    fullCloseReducedAtoms: comparison?.fullClose.grossReducedAtoms ?? null,
  };
}));
const output = resolve(REPO_ROOT, "benchmarks/policy-sweep.json");
mkdirSync(resolve(output, ".."), { recursive: true });
const scenarios = lab.scenarios.map((scenario) => scenario.id);
writeFileSync(output, `${JSON.stringify({ recordedAt: new Date().toISOString(), snapshotHash: snapshot.snapshotHash, scenarios, rows }, null, 2)}\n`);
const line = (text: string) => process.stdout.write(`${text}\n`);
line(`snapshot ${snapshot.snapshotHash}`);
line("| Buffer | Locked | Status | Rivorn cut | Pro-rata cut | Less cut |");
line("| ---: | --- | --- | ---: | ---: | ---: |");
for (const row of rows) {
  const proRata = row.proRataFeasible === false ? "infeasible" : usd(row.proRataReducedAtoms);
  const saved = row.preservedVsProRataAtoms === null ? "-" : `${usd(row.preservedVsProRataAtoms)} (${((row.savedVsProRataBps ?? 0) / 100).toFixed(2)}%)`;
  line(`| $${row.bufferUsd} | ${row.locked.join("+") || "none"} | ${row.status} | ${usd(row.rivornReducedAtoms)} | ${proRata} | ${saved} |`);
}
line(`written ${output}`);
