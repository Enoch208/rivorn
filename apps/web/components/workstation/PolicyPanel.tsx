"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { LockToggle } from "@/components/ui/LockToggle";
import { NumberField } from "@/components/ui/NumberField";

export interface PolicyValues {
  readonly bufferUsd: string;
  readonly maxGrossReductionPct: string;
  readonly maxSlippageBps: string;
  readonly maxExecutionCostUsd: string;
}

export interface PolicyPanelProps {
  readonly values: PolicyValues;
  readonly errors?: Readonly<Partial<Record<keyof PolicyValues, string>>>;
  readonly locks: readonly { readonly symbol: string; readonly locked: boolean }[];
  readonly onChange: (values: PolicyValues) => void;
  readonly onLockChange: (symbol: string, locked: boolean) => void;
  readonly onGenerate: () => void;
  readonly disabledReason?: string;
  readonly loading?: boolean;
}

const fields = [
  { key: "bufferUsd", label: "Stress buffer", unit: "USD" },
  { key: "maxGrossReductionPct", label: "Max gross reduction", unit: "%" },
  { key: "maxSlippageBps", label: "Max slippage", unit: "bps" },
  { key: "maxExecutionCostUsd", label: "Max execution cost", unit: "USD" },
] as const;

export function PolicyPanel(props: PolicyPanelProps) {
  const errorReason = Object.values(props.errors ?? {}).find(Boolean);
  return (
    <Panel title="Recovery policy" footer={
      <div className="actions">
        <Button testId="generate-plan" onClick={props.onGenerate} loading={props.loading} disabledReason={props.disabledReason || errorReason}>
          Generate recovery plan<ArrowRight size={15} aria-hidden="true" />
        </Button>
      </div>
    }>
      <div className="flow"><div className="policy-grid">
        {fields.map(field => <NumberField key={field.key} label={field.label} unit={field.unit}
          value={props.values[field.key]} error={props.errors?.[field.key]} onChange={value => props.onChange({ ...props.values, [field.key]: value })} />)}
      </div>
      <fieldset><legend className="group-label">Position locks</legend>
        <div className="inline mt-2">{props.locks.map(lock => <LockToggle key={lock.symbol} {...lock} onChange={value => props.onLockChange(lock.symbol, value)} />)}</div>
        {props.locks.length === 0 && <p className="helper">No positions available to lock.</p>}
      </fieldset></div>
    </Panel>
  );
}
