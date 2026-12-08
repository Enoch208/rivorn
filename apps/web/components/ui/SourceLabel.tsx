import { Database, Radio, Cpu } from "lucide-react";

export const localEnvironment = "Phoenix program binaries in LiteSVM (local)";

type SourceTime =
  | { readonly slot: string; readonly timestamp?: string }
  | { readonly slot?: string; readonly timestamp: string };

export type SourceLabelProps = SourceTime & {
  readonly source: string;
  readonly tone: "live" | "fixture" | "local-vm";
};

const sources = {
  live: { Icon: Radio, label: "Live", tone: "info" },
  fixture: { Icon: Database, label: "Fixture", tone: "uncertain" },
  "local-vm": { Icon: Cpu, label: localEnvironment, tone: "neutral" },
} as const;

export function SourceLabel({ source, tone, slot, timestamp }: SourceLabelProps) {
  const { Icon, label, tone: color } = sources[tone];
  return (
    <div className="source-label">
      <span className="chip" data-tone={color}><Icon size={13} aria-hidden="true" />{label}</span>
      {source !== label && <span>{source}</span>}
      {slot && <span className="mono">Slot {slot}</span>}
      {timestamp && <span className="mono">{timestamp}</span>}
    </div>
  );
}
