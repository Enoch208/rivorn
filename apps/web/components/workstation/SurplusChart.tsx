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
  { key: "before", tierKey: "beforeTier", label: "Before" },
  { key: "projected", tierKey: "projectedTier", label: "Projected" },
  { key: "observed", tierKey: "observedTier", label: "Observed" },
] as const;

interface GroupProps {
  readonly scenario: SurplusScenario;
  readonly buffer: bigint;
  readonly position: (value: bigint) => number;
}

function ScenarioBars({ scenario, buffer, position }: GroupProps) {
  const id = useId();
  const bars = series.flatMap(item => {
    const value = scenario[item.key];
    return value == null ? [] : [{ ...item, value }];
  });
  const tiers = series.flatMap(item => {
    const tier = scenario[item.tierKey];
    return tier ? [item.label + ": " + riskTierLabel(tier)] : [];
  });
  const zero = position(0n);
  const threshold = position(buffer);
  return (
    <div className="chart-group">
      <h3>{scenario.label}</h3>
      {tiers.length > 0 && <p className="helper chart-tiers">{tiers.join(" · ")}</p>}
      <div className="chart-values">
        <div aria-hidden="true" className="chart-series">{bars.map(bar => <span key={bar.key}>{bar.label}</span>)}</div>
        <svg width="100%" height={bars.length * 26} role="img" aria-labelledby={id + "-title " + id + "-description"}>
          <title id={id + "-title"}>{scenario.label + " maintenance surplus"}</title>
          <desc id={id + "-description"}>Dashed threshold at {formatUsd(buffer)}. {bars.map(bar => bar.label + " " + formatUsd(bar.value)).join(". ")}.</desc>
          <defs><pattern id={id + "-hatch"} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M-1 1l2-2M0 6l6-6M5 7l2-2" stroke="currentColor" strokeWidth="1.3" />
          </pattern></defs>
          <g aria-label={scenario.label}>
            {bars.map((bar, index) => {
              const end = position(bar.value);
              const color = bar.value < buffer ? "var(--color-red)" : "var(--color-mint)";
              const x = Math.min(zero, end) + "%";
              const width = Math.abs(end - zero) + "%";
              return (
                <g key={bar.key} style={{ color }}>
                  <title>{`${bar.label} ${formatUsd(bar.value)} · ${bar.value < buffer ? "Modeled shortfall" : "At or above buffer"}`}</title>
                  <rect x={x} y={index * 26 + 6} width={width} height="14" fill={bar.key === "observed" ? color : "none"}
                    stroke={color} strokeWidth="1.3" rx="1" />
                  {bar.key === "projected" && <rect x={x} y={index * 26 + 6} width={width} height="14" fill={`url(#${id}-hatch)`} />}
                  {bar.value === 0n && <circle cx={zero + "%"} cy={index * 26 + 13} r="3.5" fill={color} />}
                </g>
              );
            })}
          </g>
          <line className="zero-line" x1={zero + "%"} x2={zero + "%"} y2="100%" />
          <line className="buffer-line" x1={threshold + "%"} x2={threshold + "%"} y2="100%" />
        </svg>
        <div aria-hidden="true" className="chart-amounts mono">{bars.map(bar => <span key={bar.key}>{formatUsd(bar.value)}</span>)}</div>
      </div>
    </div>
  );
}

export function SurplusChart({ scenarios, bufferAtoms }: SurplusChartProps) {
  const values = [0n, bufferAtoms, ...scenarios.flatMap(row => series.flatMap(({ key }) => row[key] == null ? [] : [row[key]]))];
  const min = values.reduce((a, b) => a < b ? a : b);
  const max = values.reduce((a, b) => a > b ? a : b);
  const position = (value: bigint) => max === min ? 50 : 4 + Number((value - min) * 9200n / (max - min)) / 100;
  return (
    <Panel title="Maintenance surplus" eyebrow="Selected scenarios">
      {values.length === 2 ? <p className="empty">No scenario surplus values available.</p> :
        <figure className="surplus-chart">
          <figcaption className="chart-legend">
            <span><i className="series-before" />Before</span><span><i className="series-projected" />Projected</span>
            {scenarios.some(row => row.observed !== undefined) && <span><i className="series-observed" />Observed</span>}<span><i className="series-zero" />Zero</span>
            <span><i className="series-buffer" />Policy buffer {formatUsd(bufferAtoms)}</span>
          </figcaption>
          {scenarios.map(row => <ScenarioBars key={row.id} scenario={row} buffer={bufferAtoms} position={position} />)}
          <table className="sr-only"><caption>Signed maintenance surplus in USD against a policy buffer of {formatUsd(bufferAtoms)}</caption>
            <thead><tr><th scope="col">Scenario</th>{series.map(item => <th key={item.key} scope="col">{item.label}</th>)}</tr></thead>
            <tbody>{scenarios.map(row => <tr key={row.id}><th scope="row">{row.label}</th>
              {series.map(({ key }) => <td key={key}>{row[key] == null ? "Unavailable" : formatUsd(row[key])}</td>)}</tr>)}</tbody>
          </table>
        </figure>}
    </Panel>
  );
}
