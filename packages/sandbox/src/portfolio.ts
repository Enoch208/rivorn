import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CaptureSchema, type Capture } from "@rivorn/phoenix-adapter";
import { PolicySchema, ScenarioSchema } from "@rivorn/risk-core";
import { UnsignedDecimalString } from "@rivorn/shared";
import { z } from "zod";
import { REPO_ROOT } from "./programs";

export const DemoPositionSchema = z.object({
  symbol: z.string(),
  side: z.enum(["LONG", "SHORT"]),
  baseLots: UnsignedDecimalString,
});
export type DemoPosition = z.infer<typeof DemoPositionSchema>;

export const RecoveryLabSchema = z.object({
  schemaVersion: z.literal(1),
  label: z.string(),
  collateralAtoms: UnsignedDecimalString,
  positions: z.array(DemoPositionSchema).min(1).max(3),
  scenarios: z.array(ScenarioSchema).min(1).max(4),
  policy: PolicySchema,
});
export type RecoveryLab = z.infer<typeof RecoveryLabSchema>;

export const CAPTURE_PATH = resolve(REPO_ROOT, "fixtures/phoenix-mainnet-markets.json");
export const RECOVERY_LAB_PATH = resolve(REPO_ROOT, "fixtures/recovery-lab.json");

export const loadCapture = (path: string = CAPTURE_PATH): Capture => CaptureSchema.parse(JSON.parse(readFileSync(path, "utf8")));

export const loadRecoveryLab = (path: string = RECOVERY_LAB_PATH): RecoveryLab =>
  RecoveryLabSchema.parse(JSON.parse(readFileSync(path, "utf8")));
