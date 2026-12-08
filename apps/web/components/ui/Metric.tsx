import type { Tone } from "./StatusChip";

export interface MetricProps {
  readonly label: string;
  readonly value: string;
  readonly sub?: string;
  readonly tone?: Tone;
}

export function Metric({ label, value, sub, tone }: MetricProps) {
  return (
    <dl className="metric">
      <dt>{label}</dt>
      <dd data-ink={tone}>{value}</dd>
      {sub && <dd className="helper">{sub}</dd>}
    </dl>
  );
}
