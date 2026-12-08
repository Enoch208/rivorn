import { StatusChip } from "@/components/ui/StatusChip";

const outcomes = {
  NO_ACTION: { tone: "meets", title: "No reduction needed", body: "The current portfolio meets selected scenarios at the requested buffer." },
  FEASIBLE: { tone: "meets", title: "Reduce-only plan found", body: "The projected portfolio meets selected scenarios at the requested buffer." },
  NO_FEASIBLE_PLAN_FOUND: { tone: "uncertain", title: "No feasible plan found in the searched grid", body: "The search found no reduce-only plan within the selected limits." },
  UNSUPPORTED: { tone: "uncertain", title: "Account unsupported for planning", body: "This account can be inspected. Plan generation is unavailable for its current state." },
  STALE_DATA: { tone: "uncertain", title: "Snapshot is stale", body: "A fresh account and market snapshot is needed to evaluate this policy." },
} as const;

export interface SolverStatusCalloutProps {
  readonly status: keyof typeof outcomes;
  readonly reasons: readonly string[];
  readonly searchMetadata: string;
}

export function SolverStatusCallout({ status, reasons, searchMetadata }: SolverStatusCalloutProps) {
  const { title, body, tone } = outcomes[status];
  return (
    <section className="solver-callout" aria-live="polite">
      <span data-testid="plan-status"><StatusChip tone={tone}>{status}</StatusChip></span><h2>{title}</h2><p>{body}</p>
      {reasons.length > 0 && <ul className="reason-list">{reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>}
      <p className="helper mono">{searchMetadata}</p>
    </section>
  );
}
