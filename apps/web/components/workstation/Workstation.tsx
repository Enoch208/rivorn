"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { localEnvironment } from "@/components/ui/SourceLabel";
import type { WorkspaceResponse } from "@/lib/contracts";
import { useWorkspace } from "@/lib/client/use-workspace";
import { AppFrame, type StageName } from "./AppFrame";
import { PortfolioStage } from "./PortfolioStage";
import { StressStage } from "./StressStage";
import { PlanStage } from "./PlanStage";
import { OrderReview } from "./OrderReview";
import { ExecutionStage } from "./ExecutionStage";
import { SimulationStage } from "./SimulationStage";
import { ReceiptStage } from "./ReceiptStage";

const nextLabels: Partial<Record<StageName, string>> = {
  Portfolio: "Set stress scenarios", Stress: "View generated plan", Plan: "Review order set", Review: "View execution", Execute: "View receipt",
};

export function Workstation({ workspace }: { readonly workspace: WorkspaceResponse }) {
  const flow = useWorkspace(workspace);
  const { stage, stages, pending, prepared, result, liveApproval } = flow;
  const live = workspace.mode === "LIVE_READ_ONLY";
  const symbols = workspace.positions.map(row => row.symbol);
  const scenarioSymbols = Array.from(new Set([...symbols, ...flow.draft.scenarios.flatMap(row => Object.keys(row.shocks))]));
  const currentIndex = stages.indexOf(stage);
  const previous = stages[currentIndex - 1];
  const next = stages[currentIndex + 1];
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = pending === "plan" ? "Generating the recovery plan…" : pending === "execute" ? "Waiting for the local execution result…" :
    pending === "simulate" ? "Waiting for the mainnet simulation…" : undefined;
  useEffect(() => { heading.current?.focus(); }, [stage]);

  return <AppFrame live={live} currentStage={stage} furthestStage={flow.furthest} onStageChange={flow.navigate} blocked={flow.blocked} busyReason={busy}
    environmentBadge={<StatusChip tone={workspace.executable ? "neutral" : "info"}>{workspace.executable ? localEnvironment : "Phoenix mainnet · read-only"}</StatusChip>}>
    <div className="flow" data-testid="workspace-ready">
      <header className="workspace-title">
        <div><p className="eyebrow">{workspace.label}</p><h1 ref={heading} tabIndex={-1}>{stage}</h1></div>
        <Link href="/" className="button button-ghost">Return to entry</Link>
      </header>
      {live && stage !== "Simulate" && <p className="workspace-note">Mainnet is read-only. Approved orders can be simulated without signing or broadcasting.</p>}
      {flow.stale && <p className="workspace-note" role="status">Previous plan superseded. {pending === "plan" ? "Recomputing with the current inputs…" : "Recompute to review the current inputs."}</p>}
      {flow.error && <p className="request-error" role="alert">{flow.error}</p>}
      {stage === "Portfolio" && <PortfolioStage workspace={workspace} />}
      {stage === "Stress" && <StressStage flow={flow} symbols={symbols} scenarioSymbols={scenarioSymbols} />}
      {stage === "Plan" && prepared && <PlanStage prepared={prepared} flow={flow} symbols={symbols} />}
      {stage === "Review" && prepared && <OrderReview key={prepared.response.plan.id} workspace={workspace} prepared={prepared} completed={Boolean(result || liveApproval)}
        onApprove={flow.approve} onRecompute={flow.generate} />}
      {stage === "Simulate" && prepared && liveApproval && <SimulationStage prepared={prepared} evidence={liveApproval.evidence}
        pending={pending === "simulate"} onSimulate={flow.simulate} />}
      {stage === "Execute" && (prepared && result ? <ExecutionStage prepared={prepared} execution={result.execution} /> :
        <p role="status">{pending === "execute" ? "Executing the approved orders on Phoenix program binaries in LiteSVM (local)…" :
          "No execution result returned. Return to Review to check the order set."}</p>)}
      {stage === "Receipt" && result && <ReceiptStage receipt={result.receipt} />}
      <nav className="stage-actions" aria-label="Stage navigation">
        {previous && <Button variant="secondary" onClick={() => flow.navigate(previous)} disabledReason={busy || flow.blocked[previous]}>
          <ArrowLeft size={14} aria-hidden="true" />Back to {previous}</Button>}
        {next && (stage !== "Stress" || prepared) && (stage !== "Review" || result || liveApproval) &&
          <Button testId={stage === "Plan" ? "to-review" : undefined} onClick={() => flow.navigate(next)} disabledReason={busy || flow.blocked[next]}>
            {next === "Simulate" ? "View simulation" : nextLabels[stage]}<ArrowRight size={14} aria-hidden="true" /></Button>}
      </nav>
    </div>
  </AppFrame>;
}
