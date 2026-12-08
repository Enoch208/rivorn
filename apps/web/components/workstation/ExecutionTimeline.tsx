import type { ReactNode } from "react";
import type { ExecutionResult } from "@rivorn/receipts";
import { Check, CircleDashed } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { Disclosure } from "@/components/ui/Disclosure";
import { StatusChip, type Tone } from "@/components/ui/StatusChip";
import { localEnvironment } from "@/components/ui/SourceLabel";
import { CheckList } from "./CheckList";

interface StepProps {
  readonly title: string;
  readonly status: string;
  readonly tone: Tone;
  readonly children: ReactNode;
}

function Step({ title, status, tone, children }: StepProps) {
  const Icon = tone === "meets" ? Check : CircleDashed;
  return <li><span className="timeline-icon" data-ink={tone}><Icon size={16} aria-hidden="true" /></span>
    <div><h3>{title}</h3><div className="helper">{children}</div></div><StatusChip tone={tone}>{status}</StatusChip>
  </li>;
}

export function ExecutionTimeline({ execution }: { readonly execution: ExecutionResult }) {
  const { orders, timings, observedAfter, observedMeetsPolicy } = execution;
  const inspected = orders.length > 0 && orders.every(({ order }) => order.inspectionPassed && order.inspection.length && order.inspection.every(check => check.passed));
  const fills = orders.flatMap(order => order.fills);
  return <Panel title="Execution timeline" footer={<p className="helper">{localEnvironment}</p>}>
    <ol className="timeline">
      <Step title="Rebuild sandbox" status="Rebuilt" tone="meets">{timings.rebuildMs.toFixed(1)} ms</Step>
      <Step title="Verify pre-state hash" status={execution.preStateMatches ? "Match" : "Mismatch"} tone={execution.preStateMatches ? "meets" : "breach"}>
        <dl className="hashes code-card"><div><dt>Expected</dt><dd><code>{execution.snapshotHash}</code></dd></div>
          <div><dt>Rebuilt</dt><dd><code>{execution.preStateHash}</code></dd></div></dl>
      </Step>
      <Step title="Inspect accounts" status={inspected ? "Passed" : orders.length ? "Incomplete or failed" : "No orders"} tone={inspected ? "meets" : "uncertain"}>
        {orders.map(({ order }) => <Disclosure key={order.index} summary={order.symbol + " instruction checks"}><CheckList checks={order.inspection} /></Disclosure>)}
      </Step>
      <Step title="Send orders" status={execution.status} tone={execution.status === "COMPLETED" ? "meets" : "uncertain"}>
        <p>{execution.marketCondition} · {timings.executeMs.toFixed(1)} ms</p>
        {execution.marketConditionNote && <p>{execution.marketConditionNote}</p>}
        {orders.map(item => <div className="send-result" key={item.order.index}>
          <strong>{item.order.symbol} · {item.outcome}</strong>
          <p>Signature <code>{item.signature ?? "None returned"}</code></p>
          {item.errorName && <p className="error">{item.errorName}</p>}{item.errorMessage && <p>{item.errorMessage}</p>}
        </div>)}
      </Step>
      <Step title="Decode fills" status={fills.length ? "Observed" : "No fills"} tone={fills.length ? "meets" : "neutral"}>
        {fills.length} decoded fill events
      </Step>
      <Step title="Read post-state" status={execution.postStateHash ? "Observed" : "Unavailable"} tone={execution.postStateHash ? "meets" : "uncertain"}>
        {execution.postStateHash ? <div className="code-card"><p className="code-label">Post-state hash</p><code>{execution.postStateHash}</code></div>
          : "No post-state hash returned."}
      </Step>
      <Step title="Rerun scenarios" status={observedAfter.length ? observedMeetsPolicy ? "Meets" : "Does not meet" : "Unavailable"}
        tone={observedAfter.length ? observedMeetsPolicy ? "meets" : "breach" : "uncertain"}>
        {observedAfter.length} observed scenario results · Reconciliation {timings.reconcileMs.toFixed(1)} ms
      </Step>
    </ol>
  </Panel>;
}
