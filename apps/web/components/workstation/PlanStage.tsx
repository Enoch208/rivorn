import { formatBps, toBig } from "@rivorn/shared";
import { Button } from "@/components/ui/Button";
import { LockToggle } from "@/components/ui/LockToggle";
import { Panel } from "@/components/ui/Panel";
import { surplusRows } from "@/lib/client/surplus";
import type { Planned, WorkspaceFlow } from "@/lib/client/use-workspace";
import { ActionTable } from "./ActionTable";
import { PlanComparison, StrategyCard } from "./PlanComparison";
import { SolverStatusCallout } from "./SolverStatusCallout";
import { SurplusChart } from "./SurplusChart";

interface Props {
  readonly prepared: Planned;
  readonly flow: WorkspaceFlow;
  readonly symbols: readonly string[];
}

export function PlanStage({ prepared, flow, symbols }: Props) {
  const { response: { plan, planMs }, inputs } = prepared;
  const { search, closestCandidate } = plan;
  const metadata = [
    `${search.candidatesEvaluated} candidates evaluated`, `${search.refinementCandidatesEvaluated} refinement candidates evaluated`,
    `Grid step ${formatBps(search.gridStepBps)}`, `Exhaustive within grid: ${search.exhaustiveWithinGrid ? "yes" : "no"}`,
    `Stopped by ${search.stoppedBy}`, `Search ${search.elapsedMs.toFixed(1)} ms`, `Plan generation ${planMs.toFixed(1)} ms`,
  ];
  return <>
    <SolverStatusCallout status={plan.status} reasons={plan.reasonCodes} searchMetadata={metadata.join(" · ")} />
    {plan.comparison && <PlanComparison comparison={plan.comparison} closestCandidate={closestCandidate} />}
    <Panel title="Position locks" actions={<Button testId="recompute" variant="secondary" onClick={flow.generate}
      loading={flow.pending === "plan"} disabledReason={flow.valid.reason}>Recompute</Button>}>
      <fieldset className="inline" disabled={Boolean(flow.pending)}><legend className="sr-only">Position locks</legend>
        {symbols.map(symbol => <LockToggle key={symbol} symbol={symbol} locked={flow.draft.locks.includes(symbol)} onChange={value => flow.lock(symbol, value)} />)}
      </fieldset>
    </Panel>
    <SurplusChart scenarios={surplusRows(inputs.scenarios, plan.before, plan.projectedAfter)} bufferAtoms={toBig(inputs.policy.minStressBufferAtoms)} />
    {plan.status === "NO_FEASIBLE_PLAN_FOUND" ? <Panel title="Closest evaluated candidate">
      {closestCandidate ? <StrategyCard label="Rivorn search" result={closestCandidate} /> : <p className="empty">The search returned no evaluated candidate.</p>}
    </Panel> : <Panel title="Reduce-only actions"><ActionTable actions={plan.actions} snapshot={inputs.snapshot} /></Panel>}
    {plan.residualStates.length > 0 && <Panel title="Partial execution scenarios">
      <ul className="reason-list">{plan.residualStates.map(row => <li key={row.filledSymbols.join(",")}>
        If execution stops after {row.filledSymbols.join(", ")}: {row.meetsPolicy ? "meets" : "does not meet"} selected scenarios
      </li>)}</ul>
    </Panel>}
  </>;
}
