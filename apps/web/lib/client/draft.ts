import { PolicySchema, ScenarioSchema, type Policy, type Scenario } from "@rivorn/risk-core";
import type { PolicyValues } from "@/components/workstation/PolicyPanel";
import type { ScenarioDraft } from "@/components/workstation/ScenarioEditor";
import type { WorkspaceResponse } from "@/lib/contracts";

export interface Draft {
  readonly policy: PolicyValues;
  readonly scenarios: readonly ScenarioDraft[];
  readonly locks: readonly string[];
}

function decimalInput(native: string, places: number) {
  const digits = native.padStart(places + 1, "0");
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return digits.slice(0, -places) + (fraction ? "." + fraction : "");
}

export function initialDraft(workspace: WorkspaceResponse): Draft {
  const { policy, scenarios } = workspace;
  return {
    policy: {
      bufferUsd: decimalInput(policy.minStressBufferAtoms, 6),
      maxGrossReductionPct: decimalInput(String(policy.maxGrossReductionBps), 2),
      maxSlippageBps: String(policy.maxSlippageBps),
      maxExecutionCostUsd: decimalInput(policy.maxExecutionCostAtoms, 6),
    },
    locks: policy.lockedSymbols,
    scenarios: scenarios.map(row => ({
      id: row.id, label: row.label,
      shocks: Object.fromEntries(Object.entries(row.shockBpsBySymbol).map(([key, value]) => [key, String(value)])),
    })),
  };
}

function nativeAmount(input: string, places: number) {
  const value = input.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > places) return null;
  return BigInt(whole + fraction.padEnd(places, "0")).toString();
}

const integer = (value: string) => /^-?\d+$/.test(value.trim()) ? Number(value) : NaN;

function validatePolicy(draft: Draft) {
  const { policy } = draft;
  const percent = nativeAmount(policy.maxGrossReductionPct, 2);
  const parsed = PolicySchema.safeParse({
    minStressBufferAtoms: nativeAmount(policy.bufferUsd, 6),
    maxGrossReductionBps: percent === null ? NaN : Number(percent),
    maxSlippageBps: integer(policy.maxSlippageBps),
    maxExecutionCostAtoms: nativeAmount(policy.maxExecutionCostUsd, 6),
    lockedSymbols: draft.locks,
  });
  const errors: Partial<Record<keyof PolicyValues, string>> = {};
  const moneyMessage = "Enter a nonnegative USD amount with up to six decimal places.";
  for (const issue of parsed.error?.issues ?? []) {
    switch (issue.path[0]) {
      case "minStressBufferAtoms": errors.bufferUsd = moneyMessage; break;
      case "maxExecutionCostAtoms": errors.maxExecutionCostUsd = moneyMessage; break;
      case "maxGrossReductionBps": errors.maxGrossReductionPct = "Enter 0–100% with up to two decimal places."; break;
      case "maxSlippageBps": errors.maxSlippageBps = "Enter a whole number from 1 to 2000 bps."; break;
    }
  }
  return { policy: parsed.data, errors, lockError: parsed.error?.issues.find(issue => issue.path[0] === "lockedSymbols")?.message };
}

export function validateDraft(draft: Draft) {
  const policy = validatePolicy(draft);
  const scenarioErrors: Record<string, Record<string, string>> = {};
  const scenarios: Scenario[] = [];
  for (const row of draft.scenarios) {
    const shocks = Object.entries(row.shocks).filter(([, value]) => value.trim() !== "");
    const parsed = ScenarioSchema.safeParse({
      id: row.id, label: row.label.trim(),
      shockBpsBySymbol: Object.fromEntries(shocks.map(([symbol, value]) => [symbol, integer(value)])),
    });
    if (parsed.success) scenarios.push(parsed.data);
    else {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "shockBpsBySymbol") fields[String(issue.path[1])] = "Enter a whole shock from −9000 to 10000 bps.";
        else fields[String(issue.path[0])] = issue.message;
      }
      scenarioErrors[row.id] = fields;
    }
  }
  const reason = draft.scenarios.length < 1 || draft.scenarios.length > 4 ? "Select one to four scenarios."
    : policy.lockError ?? (!policy.policy || Object.keys(scenarioErrors).length ? "Correct the highlighted fields." : undefined);
  const inputs: { policy: Policy; scenarios: Scenario[] } | undefined = policy.policy && !reason ? { policy: policy.policy, scenarios } : undefined;
  return { inputs, reason, policyErrors: policy.errors, scenarioErrors };
}
