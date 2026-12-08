import { formatUsd } from "@rivorn/shared";
import { useId } from "react";
import { Panel } from "@/components/ui/Panel";
import { riskTierLabel } from "@/lib/client/format";

export interface SurplusScenario {
  readonly id: string;
  readonly label: string;
  readonly before?: bigint;
  readonly projected?: bigint;
  readonly observed?: bigint;
  readonly beforeTier?: string;
  readonly projectedTier?: string;
  readonly observedTier?: string;
}

export interface SurplusChartProps {
  readonly scenarios: readonly SurplusScenario[];
  readonly bufferAtoms: bigint;
}

const series = [
  { key: "before", tier: "beforeTier", label: "Before" },
  { key: "projected", tier: "projectedTier", label: "Projected" },
  { key: "observed", tier: "observedTier", label: "Observed" },
] as const;

const strokes = [
  { color: "var(--color-teal)", dash: undefined },
  { color: "var(--color-pink)", dash: "7 3" },
  { color: "var(--color-mint)", dash: "2 3" },
  { color: "var(--color-secondary)", dash: "10 3 2 3" },
];

export function SurplusChart({ scenarios, bufferAtoms }: SurplusChartProps) {
  const id = useId();
  const columns = series.filter(item => scenarios.some(row => row[item.key] !== undefined));
  const values = [0n, bufferAtoms, ...scenarios.flatMap(row => columns.flatMap(({ key }) => row[key] ?? []))];
  const min = values.reduce((a, b) => a < b ? a : b);
  const max = values.reduce((a, b) => a > b ? a : b);
  const y = (value: bigint) => (min === max ? 50 : 92 - Number((value - min) * 8400n / (max - min)) / 100) + "%";
  const x = (column: number) => (columns.length < 2 ? 50 : 4 + column * 92 / (columns.length - 1)) + "%";
  return <Panel title="Maintenance surplus" eyebrow="Selected scenarios">
    {!columns.length ? <p className="empty">No scenario surplus values available.</p> :
      <figure className="surplus-chart">
        <figcaption className="plot-key"><span><i />Zero</span><span><i />Policy buffer {formatUsd(bufferAtoms)}</span></figcaption>
        <div className="plot-area" aria-hidden="true">
          <div className="plot-axis"><span>{formatUsd(max)}</span>{min !== max && <span>{formatUsd(min)}</span>}</div>
          <svg width="100%" height="164">
            <defs><pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="8" cy="8" r=".8" fill="var(--color-border)" />
            </pattern></defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
            <line x2="100%" y1={y(0n)} y2={y(0n)} stroke="var(--color-muted)" />
            <line x2="100%" y1={y(bufferAtoms)} y2={y(bufferAtoms)} stroke="var(--color-amber)" strokeDasharray="4 4" />
            {scenarios.map((row, index) => {
              const { color, dash } = strokes[index % strokes.length];
              return <g key={row.id} stroke={color}>
                {columns.map(({ key }, column) => {
                  const value = row[key];
                  const previous = column ? row[columns[column - 1].key] : undefined;
                  if (value === undefined) return null;
                  return <g key={key}>
                    {previous !== undefined && <line x1={x(column - 1)} x2={x(column)} y1={y(previous)} y2={y(value)} strokeWidth="1.5" strokeDasharray={dash} />}
                    <circle cx={x(column)} cy={y(value)} r="3.5" fill="var(--color-page)" strokeWidth="1.5" />
                  </g>;
                })}
              </g>;
            })}
          </svg>
          <div className="plot-columns">{columns.map(item => <span key={item.key}>{item.label}</span>)}</div>
        </div>
        {scenarios.map((row, index) => <div key={row.id} className="scenario-readout">
          <h3><i style={{ background: strokes[index % strokes.length].color }} />{row.label}</h3>
          <dl>{columns.map(({ key, tier, label }) => {
            const value = row[key];
            return <div key={key}><dt>{label}</dt><dd>{value === undefined ? "Unavailable" : formatUsd(value)}</dd>
              {row[tier] && <dd className="helper">{riskTierLabel(row[tier])}</dd>}
            </div>;
          })}</dl>
        </div>)}
      </figure>}
  </Panel>;
}
