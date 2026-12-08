import type { Comparison, StrategySummary } from "@rivorn/risk-core";
import { formatBps, toBig } from "@rivorn/shared";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { Disclosure } from "@/components/ui/Disclosure";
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

interface ComparisonRow {
  readonly label: string;
  readonly result: StrategySummary | null;
  readonly detail?: string;
}

const amount = (row: ComparisonRow, key: "grossReducedAtoms" | "costAtoms" | "worstSurplusAtoms") => {
  const value = row.result?.[key];
  return value != null && row.result?.worstSurplusAtoms != null ? usd(value) : "—";
};

const columns: readonly Column<ComparisonRow>[] = [
  { key: "strategy", label: "Strategy", render: row => <div><strong>{row.label}</strong>
    {row.detail && <p className="helper">{row.detail}</p>}</div> },
  { key: "cut", label: "Exposure cut", numeric: true, mono: true, render: row => amount(row, "grossReducedAtoms") },
  { key: "cost", label: "Modeled cost", numeric: true, mono: true, render: row => amount(row, "costAtoms") },
  { key: "surplus", label: "Worst stressed surplus", numeric: true, mono: true, render: row => amount(row, "worstSurplusAtoms") },
  { key: "meets", label: "Meets buffer", align: "right", render: ({ result }) => <StatusChip tone={result?.feasible ? "meets" : "uncertain"}>
    {result?.feasible ? "Yes" : result ? "No" : "No plan found"}
  </StatusChip> },
];

export function PlanComparison({ comparison, closestCandidate }: { readonly comparison: Comparison; readonly closestCandidate: StrategySummary | null }) {
  const { rivorn, proRata, fullClose, exposurePreservedVsProRataAtoms: preserved, reductionSavedVsProRataBps: saved } = comparison;
  const comparableSaving = comparison.comparable && preserved !== null && toBig(preserved) > 0n && saved !== null;
  const { closeLargestFirst, doNothing } = comparison;
  const closed = closeLargestFirst?.closedSymbols;
  const largestCut = closeLargestFirst?.feasible && rivorn?.feasible ? toBig(closeLargestFirst.grossReducedAtoms) - toBig(rivorn.grossReducedAtoms) : 0n;
  const rows: ComparisonRow[] = [
    { label: "Rivorn", result: rivorn ?? closestCandidate, detail: !rivorn && closestCandidate ? "Closest evaluated cut" : undefined },
    { label: "Pro-rata", result: proRata, detail: !proRata.feasible && proRata.results.length ? "Closest evaluated trim" : undefined },
    { label: "Close largest first", result: closeLargestFirst ?? null,
      detail: [closed && (closed.length ? `Close ${closed.join(", ")}.` : "No positions closed."), closeLargestFirst?.reason].filter(Boolean).join(" ") },
    { label: "Do nothing", result: doNothing ?? null },
  ];
  const details = <>
    <div className="strategy-grid">
      <StrategyCard label="Rivorn plan" result={rivorn} /><StrategyCard label="Pro-rata trim" result={proRata} />
      <StrategyCard label="Full close" result={fullClose} />
    </div>
    <div className="comparison-legend"><span><i className="legend-cut" />Reduced</span><span><i className="legend-retained" />Retained</span></div>
  </>;
  return <section className="panel plan-comparison">
    <p className="eyebrow">Plan comparison · Identical risk constraints</p>
    {comparableSaving ? <h2 data-testid="comparison-headline" className="comparison-headline">Same constraint, <em>{usd(preserved)}</em> less exposure cut than pro-rata ({formatBps(saved)} less)</h2>
      : proRata.feasible && largestCut > 0n ? <>
        <h2 data-testid="comparison-headline" className="comparison-headline">Same constraint, <em>{usd(largestCut.toString())}</em> less exposure cut than closing the largest position first</h2>
        <p className="helper">{comparison.note}</p>
      </>
      : <h2 className="comparison-headline">{proRata.feasible ? comparison.note : "Pro-rata found no feasible trim in 1% steps"}</h2>}
    {closeLargestFirst && doNothing ? <>
      <h3 className="group-title">Same constraint, four ways</h3>
      <DataTable caption="Same constraint, four ways" rows={rows} columns={columns} rowKey={row => row.label}
        emptyText="No strategies evaluated." />
      <Disclosure summary="Exposure retained and full-close comparison">{details}</Disclosure>
    </> : details}
  </section>;
}
