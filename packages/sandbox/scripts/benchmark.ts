import { mkdirSync, writeFileSync } from "node:fs";
import { arch, cpus, platform } from "node:os";
import { resolve } from "node:path";
import { planForSnapshot } from "@rivorn/phoenix-adapter";
import { buildReceipt } from "@rivorn/receipts";
import { canonicalHash } from "@rivorn/shared";
import { REPO_ROOT, buildFixtureExchange, executePlan, loadCapture, loadRecoveryLab, replayReceipt, snapshotFromVm, verifiedProgramPaths } from "../src/index";

const runs = Number(process.argv.find((arg) => arg.startsWith("--runs="))?.slice("--runs=".length) ?? "10");
const capture = loadCapture();
const lab = loadRecoveryLab();
const programs = verifiedProgramPaths();
const environment = { capture, lab, programs };
const samples = new Map<string, number[]>();
const time = async <T>(name: string, task: () => Promise<T> | T): Promise<T> => {
  const started = performance.now();
  const value = await task();
  samples.set(name, [...(samples.get(name) ?? []), performance.now() - started]);
  return value;
};
const lockSets: Record<string, string[]> = { "plan, no locks": [], "plan, SOL locked": ["SOL"], "plan, SOL+BTC locked": ["SOL", "BTC"] };
const search: Record<string, unknown> = {};

for (let run = 0; run < runs; run += 1) {
  const exchange = await time("fixture exchange build", () => buildFixtureExchange(capture, lab, programs));
  const snapshot = await time("snapshot read", () => snapshotFromVm(exchange));
  for (const [name, lockedSymbols] of Object.entries(lockSets)) {
    const plan = await time(name, () => planForSnapshot({ snapshot, scenarios: lab.scenarios, policy: { ...lab.policy, lockedSymbols }, createdAtMs: Date.now() }));
    const { elapsedMs, ...stats } = plan.search;
    search[name] = { status: plan.status, searchMs: Math.round(elapsedMs * 10) / 10, ...stats };
  }
  const plan = planForSnapshot({ snapshot, scenarios: lab.scenarios, policy: lab.policy, createdAtMs: Date.now() });
  const execution = await time("execute: rebuild, send, reconcile", () => executePlan({ snapshot, scenarios: lab.scenarios, policy: lab.policy, plan, marketCondition: "AS_PLANNED", nowMs: Date.now() }, environment));
  if (execution.status !== "COMPLETED") throw new Error(`run ${run}: execution ${execution.status} ${execution.reasonCodes.join(",")}`);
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
  const checks = await time("receipt replay, 13 checks", () => replayReceipt(receipt, environment));
  if (!checks.every((check) => check.passed)) throw new Error(`run ${run}: receipt replay failed`);
}

const round = (value: number) => Math.round(value * 10) / 10;
const timings = Object.fromEntries([...samples].map(([name, values]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return [name, { medianMs: round(sorted[Math.floor((sorted.length - 1) / 2)] ?? 0), minMs: round(sorted[0] ?? 0), maxMs: round(sorted.at(-1) ?? 0) }];
}));
const cpu = cpus()[0]?.model ?? "unknown";
const machine = { platform: platform(), arch: arch(), cpu, cores: cpus().length, node: process.version };
const output = resolve(REPO_ROOT, "benchmarks/timings.json");
mkdirSync(resolve(output, ".."), { recursive: true });
writeFileSync(output, `${JSON.stringify({ recordedAt: new Date().toISOString(), runs, machine, timings, search }, null, 2)}\n`);
const line = (text: string) => process.stdout.write(`${text}\n`);
line(`${runs} runs on ${platform()} ${arch()} ${cpu}, node ${process.version}`);
line("| Step | Median | Min | Max |");
line("| --- | ---: | ---: | ---: |");
for (const [name, stats] of Object.entries(timings)) line(`| ${name} | ${stats.medianMs} ms | ${stats.minMs} ms | ${stats.maxMs} ms |`);
line(`search ${JSON.stringify(search)}`);
line(`written ${output}`);
