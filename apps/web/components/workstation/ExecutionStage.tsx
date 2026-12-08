import type { ExecutionResult } from "@rivorn/receipts";
import { Metric } from "@/components/ui/Metric";
import { Panel } from "@/components/ui/Panel";
import { StatusChip } from "@/components/ui/StatusChip";
import { usd } from "@/lib/client/format";
import type { Planned } from "@/lib/client/use-workspace";
import { ExecutionTimeline } from "./ExecutionTimeline";
import { FillEvidence } from "./FillEvidence";

export function ExecutionStage({ prepared, execution }: { readonly prepared: Planned; readonly execution: ExecutionResult }) {
  const { inputs, response: { plan } } = prepared;
  return <>
    <Panel title="Execution result" actions={<span data-testid="execution-status"><StatusChip tone={execution.status === "COMPLETED" ? "meets" : "uncertain"}>{execution.status}</StatusChip></span>}>
      <p>{execution.reasonCodes.join(" · ") || "No execution reason codes returned."}</p>
      <div className="execution-metrics">
        <Metric label="Observed exposure reduced" value={usd(execution.observedGrossReducedAtoms)} />
        <Metric label="Observed fees" value={usd(execution.observedFeeAtoms)} />
      </div>
      <dl className="facts">
        {execution.status === "PARTIAL" && <div><dt>Filled orders</dt><dd>{execution.orders.filter(item => item.outcome === "FILLED").map(item => item.order.symbol).join(", ")}</dd></div>}
        {execution.observedAfter.map(row => <div key={row.scenarioId}><dt>{inputs.scenarios.find(s => s.id === row.scenarioId)?.label ?? row.scenarioId} · residual surplus</dt>
          <dd>{usd(row.maintenanceSurplusAtoms, true)} · {row.meetsPolicy ? "Meets" : "Does not meet"}</dd></div>)}
      </dl>
    </Panel>
    <ExecutionTimeline execution={execution} />
    {execution.orders.map(item => <FillEvidence key={item.order.index} item={item} action={plan.actions[item.order.index]} snapshot={inputs.snapshot} />)}
  </>;
}
