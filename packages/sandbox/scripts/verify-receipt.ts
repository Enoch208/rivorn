import { readFileSync } from "node:fs";
import { loadCapture, loadRecoveryLab, replayReceipt, verifiedProgramPaths } from "../src/index";

const path = process.argv[2];
if (!path) {
  process.stderr.write("usage: pnpm receipt:verify <receipt.json>\n");
  process.exit(2);
}
const started = performance.now();
const checks = await replayReceipt(JSON.parse(readFileSync(path, "utf8")), { capture: loadCapture(), lab: loadRecoveryLab(), programs: verifiedProgramPaths() });
for (const item of checks) {
  process.stdout.write(`${item.passed ? "PASS" : "FAIL"}  ${item.label}  (${item.detail})\n`);
}
const passed = checks.every((item) => item.passed);
process.stdout.write(`${passed ? "VERIFIED" : "NOT VERIFIED"}: ${checks.filter((item) => item.passed).length}/${checks.length} checks in ${(performance.now() - started).toFixed(0)} ms\n`);
process.exit(passed ? 0 : 1);
