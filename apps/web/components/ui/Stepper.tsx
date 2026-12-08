"use client";

import { useState, type ReactNode } from "react";
import { Check, Circle, CircleDot, LockKeyhole } from "lucide-react";

export type StageState = "done" | "current" | "upcoming" | "blocked";

export interface Stage {
  readonly label: string;
  readonly state: StageState;
  readonly reason?: string;
  readonly onSelect?: () => void;
  readonly icon?: ReactNode;
}

export interface StepperProps {
  readonly stages: readonly Stage[];
  readonly label?: string;
}

const icons = { done: Check, current: CircleDot, upcoming: Circle, blocked: LockKeyhole };

export function Stepper({ stages, label = "Workflow stages" }: StepperProps) {
  const [message, setMessage] = useState("");
  return (
    <nav aria-label={label}><ol className="stepper" aria-label={label}>
      {stages.map(stage => {
        const Icon = icons[stage.state];
        const Tag = stage.onSelect ? "button" : "span";
        return (
          <li key={stage.label} data-state={stage.state} aria-current={stage.state === "current" ? "step" : undefined}>
            <Tag className="step-label" type={stage.onSelect ? "button" : undefined} aria-disabled={stage.reason ? true : undefined}
              title={stage.reason} aria-label={stage.onSelect ? stage.label : undefined} onClick={stage.onSelect ? () => {
                setMessage(stage.reason || "");
                if (!stage.reason) stage.onSelect?.();
              } : undefined}>
              <span className="step-icon" aria-hidden="true">
                {(stage.state === "upcoming" || stage.state === "current") && stage.icon ? stage.icon : <Icon size={16} />}
              </span>
              {stage.label}<span className="sr-only">, {stage.state}</span>
            </Tag>
          </li>
        );
      })}
    </ol>{message && stages.some(stage => stage.reason === message) && <p role="status" className="helper mt-2">{message}</p>}</nav>
  );
}
