import { StatusChip } from "./StatusChip";

export const localEnvironment = "Phoenix program binaries in LiteSVM (local)";

type SourceTime =
  | { readonly slot: string; readonly timestamp?: string }
  | { readonly slot?: string; readonly timestamp: string };

export type SourceLabelProps = SourceTime & {
  readonly source: string;
  readonly tone: "live" | "fixture" | "local-vm";
};

const sources = {
  live: { label: "Live", color: "info" },
  fixture: { label: "Fixture", color: "uncertain" },
  "local-vm": { label: localEnvironment, color: "neutral" },
} as const;

export function SourceLabel({ source, tone, slot, timestamp }: SourceLabelProps) {
  const { label, color } = sources[tone];
  return <div className="source-label">
    <StatusChip tone={color}>{label}</StatusChip>
    {source !== label && <span>{source}</span>}
    {slot && <span className="mono">Slot {slot}</span>}
    {timestamp && <span className="mono">{timestamp}</span>}
  </div>;
}
