import type { ReactNode } from "react";
import { BriefcaseBusiness, Activity, SlidersHorizontal, ClipboardList, Terminal, ReceiptText, Info } from "lucide-react";
import { Stepper, type StageState } from "@/components/ui/Stepper";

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

const stageIcons = [BriefcaseBusiness, Activity, SlidersHorizontal, ClipboardList, Terminal, ReceiptText] as const;

export function AppFrame({ children, environmentBadge, currentStage, furthestStage, onStageChange, blocked, busyReason, live }: AppFrameProps) {
  const names: readonly StageName[] = live ? liveStageNames : stageNames;
  const furthest = furthestStage ?? names.indexOf(currentStage);
  const stages = names.map((label, index) => {
    const Icon = stageIcons[index];
    const state: StageState = label === currentStage ? "current" : blocked?.[label] ? "blocked" : index < furthest ? "done" : "upcoming";
    return { label, state, reason: busyReason || blocked?.[label], onSelect: onStageChange && (() => onStageChange(label)), icon: <Icon size={15} /> };
  });
  return (
    <div className="frame">
      <a className="skip-link" href="#workspace">Skip to workspace</a>
      <header className="topbar">
        <div className="frame-width topbar-inner">
          <div className="identity">
            <img src="/icon.svg" alt="" width="34" height="34" /><span className="wordmark">Rivorn</span>
            <p className="tagline">Risk understood. Exposure controlled.</p>
          </div>
          {environmentBadge}
        </div>
      </header>
      <div className="frame-width stage-band"><Stepper stages={stages} label="Recovery workflow" /></div>
      <main className="frame-width main-content" id="workspace" tabIndex={-1}>{children}</main>
      <footer className="frame-width frame-footer">
        <Info size={14} aria-hidden="true" />
        <p>Scenarios are deterministic sensitivity analyses, not forecasts.</p>
      </footer>
    </div>
  );
}
