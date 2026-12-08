import type { ReactNode } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Stepper, type StageState } from "@/components/ui/Stepper";
import { StatusChip } from "@/components/ui/StatusChip";

export const stageNames = ["Portfolio", "Stress", "Plan", "Review", "Execute", "Receipt"] as const;
export const liveStageNames = ["Portfolio", "Stress", "Plan", "Review", "Simulate"] as const;
export type StageName = typeof stageNames[number] | typeof liveStageNames[number];

export interface AppFrameProps {
  readonly children: ReactNode;
  readonly environmentBadge?: ReactNode;
  readonly currentStage: StageName;
  readonly onStageChange?: (stage: StageName) => void;
  readonly blocked?: Readonly<Partial<Record<StageName, string>>>;
  readonly busyReason?: string;
  readonly furthestStage?: number;
  readonly live?: boolean;
}

const stageCopy: Record<StageName, readonly [string, string]> = {
  Portfolio: ["Read the account", "Inspect exposure and margin at the captured marks."],
  Stress: ["Set the shocks", "Choose price moves, a surplus target and position locks."],
  Plan: ["Compare cuts", "See what each strategy keeps under the same constraints."],
  Review: ["Inspect orders", "Check each size and price limit before approval."],
  Execute: ["Trace the fills", "Follow the orders through the local Phoenix program."],
  Simulate: ["Check orders", "Read the program’s response to each unsigned order."],
  Receipt: ["Replay the result", "Compare the projection with the observed account."],
};

function FrameLinks({ live }: { readonly live?: boolean }) {
  return <nav aria-label="Site navigation" className="frame-links">
    <Link href="/" aria-current={live === undefined ? "page" : undefined}>Home</Link>
    <Link href="/lab" aria-current={live === false ? "page" : undefined}>Recovery lab</Link>
    <Link href="/inspect?example=1" aria-current={live ? "page" : undefined}>Live account</Link>
  </nav>;
}

export function AppFrame({ children, environmentBadge, currentStage, furthestStage, onStageChange, blocked, busyReason, live }: AppFrameProps) {
  const names: readonly StageName[] = live ? liveStageNames : stageNames;
  const furthest = furthestStage ?? names.indexOf(currentStage);
  const stages = names.map((label, index) => {
    const state: StageState = label === currentStage ? "current" : blocked?.[label] ? "blocked" : index < furthest ? "done" : "upcoming";
    const [title, description] = stageCopy[label];
    return { label, state, title, description, reason: busyReason || blocked?.[label], onSelect: onStageChange && (() => onStageChange(label)) };
  });
  return <div className="frame">
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <header className="topbar"><div className="frame-width topbar-inner">
      <Link href="/" className="identity"><img src="/icon.svg" alt="" width="28" height="28" /><span className="wordmark">Rivorn</span></Link>
      <div className="desktop-links"><FrameLinks live={live} /></div>
      <div className="frame-tools">
        {environmentBadge ?? <StatusChip tone={live ? "info" : "meets"}>{live ? "Live · read-only" : "LiteSVM sandbox"}</StatusChip>}
        <details className="mobile-links"><summary aria-label="Site navigation menu"><Menu size={19} /></summary><FrameLinks live={live} /></details>
      </div>
    </div></header>
    {live === undefined ? <main id="workspace" className="frame-width" tabIndex={-1}>{children}</main> :
      <div className="frame-width workspace-shell">
        <aside className="stage-rail"><Stepper stages={stages} label="Recovery workflow" /></aside>
        <main className="main-content" id="workspace" tabIndex={-1}>{children}</main>
      </div>}
    <footer className="frame-footer"><div className="frame-width">
      <p>Scenarios are deterministic sensitivity analyses, not forecasts.</p>
      {live !== undefined && <Link className="button button-ghost" href="/">Return to entry</Link>}
    </div></footer>
  </div>;
}
