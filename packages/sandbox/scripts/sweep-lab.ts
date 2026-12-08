import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { planForSnapshot } from "@rivorn/phoenix-adapter";
import { canonicalHash, formatUsd } from "@rivorn/shared";
import { REPO_ROOT, buildFixtureExchange, loadCapture, loadRecoveryLab, snapshotFromVm, verifiedProgramPaths } from "../src/index";

const ATOMS_PER_USD = 1_000_000n;
const BUFFERS_USD = [0n, 500n, 1000n, 1500n, 2000n, 2500n, 3000n, 3500n, 4000n];
const LOCK_SETS: string[][] = [[], ["SOL"], ["BTC"], ["ETH"]];
const lab = loadRecoveryLab();
const demoPolicyHash = canonicalHash(lab.policy);
const snapshot = await snapshotFromVm(await buildFixtureExchange(loadCapture(), lab, verifiedProgramPaths()));
const usd = (atoms: string | null | undefined) => (atoms === null || atoms === undefined ? "-" : formatUsd(BigInt(atoms)));
const line = (text: string) => process.stdout.write(`${text}\n`);
const rows = LOCK_SETS.flatMap((lockedSymbols) => BUFFERS_USD.map((buffer) => {
  const policy = { ...lab.policy, lockedSymbols, minStressBufferAtoms: (buffer * ATOMS_PER_USD).toString() };
  const plan = planForSnapshot({ snapshot, scenarios: lab.scenarios, policy, createdAtMs: Date.now() });
  const comparison = plan.comparison;
  const largest = comparison?.closeLargestFirst;
  if (!largest || !comparison?.doNothing) throw new Error(`Missing manual baselines for policy ${plan.policyHash}`);
  if (plan.policyHash === demoPolicyHash) {
    line("Recorded lab policy");
    line("| Strategy | Reduced lots | Exposure cut | Exposure kept | Modeled cost | Worst stressed surplus | Meets buffer |");
    line("| --- | --- | ---: | ---: | ---: | ---: | --- |");
    for (const result of [comparison.rivorn, comparison.proRata, largest, comparison.doNothing, comparison.fullClose]) {
      if (!result) continue;
      const lots = Object.entries(result.lotsBySymbol).filter(([, size]) => BigInt(size) > 0n)
        .map(([symbol, size]) => `${symbol} ${size}`).join(", ");
      const amounts = [result.grossReducedAtoms, result.grossRetainedAtoms, result.costAtoms, result.worstSurplusAtoms];
      line(`| ${[result.strategy, lots || "none", ...amounts.map(usd), result.feasible].join(" | ")} |`);
    }
    if (largest.feasible && comparison.rivorn?.feasible) {
      const difference = BigInt(largest.grossReducedAtoms) - BigInt(comparison.rivorn.grossReducedAtoms);
      line(`Close-largest-first cut minus Rivorn cut: ${formatUsd(difference)}`);
    }
  }
  return {
    bufferUsd: buffer.toString(),
    locked: lockedSymbols,
    status: plan.status,
    rivornReducedAtoms: comparison.rivorn?.grossReducedAtoms ?? null,
    proRataFeasible: comparison.proRata.feasible,
    proRataReducedAtoms: comparison.proRata.feasible ? comparison.proRata.grossReducedAtoms : null,
    preservedVsProRataAtoms: comparison.exposurePreservedVsProRataAtoms,
    savedVsProRataBps: comparison.reductionSavedVsProRataBps,
    fullCloseReducedAtoms: comparison.fullClose.grossReducedAtoms,
    closeLargestFirst: {
      feasible: largest.feasible, reason: largest.reason, closedSymbols: largest.closedSymbols,
      grossReducedAtoms: largest.grossReducedAtoms, costAtoms: largest.costAtoms, worstSurplusAtoms: largest.worstSurplusAtoms,
    },
  };
}));
const output = resolve(REPO_ROOT, "benchmarks/policy-sweep.json");
mkdirSync(resolve(output, ".."), { recursive: true });
const scenarios = lab.scenarios.map((scenario) => scenario.id);
writeFileSync(output, `${JSON.stringify({ recordedAt: new Date().toISOString(), snapshotHash: snapshot.snapshotHash, scenarios, rows }, null, 2)}\n`);
line(`snapshot ${snapshot.snapshotHash}`);
line("| Buffer | Locked | Status | Rivorn cut | Pro-rata cut | Close largest first cut | Less cut vs pro-rata |");
line("| ---: | --- | --- | ---: | ---: | ---: | ---: |");
for (const row of rows) {
  const proRata = row.proRataFeasible === false ? "infeasible" : usd(row.proRataReducedAtoms);
  const largest = row.closeLargestFirst.feasible ? usd(row.closeLargestFirst.grossReducedAtoms) : "infeasible";
  const saved = row.preservedVsProRataAtoms === null ? "-" : `${usd(row.preservedVsProRataAtoms)} (${((row.savedVsProRataBps ?? 0) / 100).toFixed(2)}%)`;
  line(`| $${row.bufferUsd} | ${row.locked.join("+") || "none"} | ${row.status} | ${usd(row.rivornReducedAtoms)} | ${proRata} | ${largest} | ${saved} |`);
}
line(`written ${output}`);
