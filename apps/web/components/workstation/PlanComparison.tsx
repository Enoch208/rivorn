import type { Comparison, StrategySummary } from "@rivorn/risk-core";
import { formatBps, toBig } from "@rivorn/shared";
import { Panel } from "@/components/ui/Panel";
import { Metric } from "@/components/ui/Metric";
import { StatusChip } from "@/components/ui/StatusChip";
import { usd } from "@/lib/client/format";

export function StrategyCard({ label, result }: { readonly label: string; readonly result: StrategySummary | null }) {
  const evaluated = result && (result.feasible || result.worstSurplusAtoms !== null);
  const gross = evaluated && toBig(result.grossReducedAtoms) + toBig(result.grossRetainedAtoms);
  const percent = gross ? formatBps(toBig(result.grossReducedAtoms) * 10_000n / gross) : undefined;
  return <article className="strategy">
    <h3>{label}</h3>
    {result ? <>
      <StatusChip tone={result.feasible ? "meets" : "uncertain"}>{result.feasible ? "Meets selected scenarios" : "No feasible trim found"}</StatusChip>
      {result.reason && <p className="helper">{result.reason}</p>}
      {evaluated ? <>
        {!result.feasible && <p className="group-title">Closest attempt</p>}
        <Metric label="Notional reduced" value={usd(result.grossReducedAtoms)} />
        {percent && <div className="allocation" aria-label={percent + " of gross exposure reduced"} role="img"><span style={{ width: percent }} /></div>}
        <dl className="facts">
          <div><dt>Exposure retained</dt><dd>{usd(result.grossRetainedAtoms)}</dd></div>
          <div><dt>Estimated cost</dt><dd>{usd(result.costAtoms)}</dd></div>
          <div><dt>Worst modeled surplus</dt><dd>{result.worstSurplusAtoms === null ? "Unavailable" : usd(result.worstSurplusAtoms)}</dd></div>
          {!result.feasible && Object.entries(result.lotsBySymbol).map(([symbol, lots]) => <div key={symbol}><dt>{symbol} trim</dt><dd>{lots} lots</dd></div>)}
        </dl>
      </> : <p className="empty">No evaluated attempt available.</p>}
    </> : <p className="empty">No feasible plan in the searched grid.</p>}
  </article>;
}

export function PlanComparison({ comparison }: { readonly comparison: Comparison }) {
  const { rivorn, proRata, fullClose, exposurePreservedVsProRataAtoms: preserved, reductionSavedVsProRataBps: saved } = comparison;
  const headline = comparison.comparable && preserved !== null && toBig(preserved) > 0n && saved !== null
    ? `Same constraint, ${usd(preserved)} less exposure cut than pro-rata (${formatBps(saved)} less)` : undefined;
  return <Panel title="Plan comparison" eyebrow="Identical risk constraints">
    {headline ? <p data-testid="comparison-headline" className="comparison-headline">{headline}</p>
      : <p className="comparison-note">{proRata.feasible ? comparison.note : "Pro-rata found no feasible trim in 1% steps"}</p>}
    <div className="strategy-grid">
      <StrategyCard label="Rivorn plan" result={rivorn} /><StrategyCard label="Pro-rata trim" result={proRata} />
      <StrategyCard label="Full close" result={fullClose} />
    </div>
    <div className="comparison-legend"><span><i className="legend-cut" />Reduced</span><span><i className="legend-retained" />Retained</span></div>
  </Panel>;
}
