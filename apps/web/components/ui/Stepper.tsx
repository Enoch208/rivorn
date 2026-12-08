"use client";

import { useState } from "react";

export type StageState = "done" | "current" | "upcoming" | "blocked";

export interface Stage {
  readonly label: string;
  readonly state: StageState;
  readonly title: string;
  readonly description: string;
  readonly reason?: string;
  readonly onSelect?: () => void;
}

export function Stepper({ stages, label = "Workflow stages" }: { readonly stages: readonly Stage[]; readonly label?: string }) {
  const [message, setMessage] = useState("");
  const current = stages.findIndex(stage => stage.state === "current");
  return <nav aria-label={label} className="step-navigation">
    <ol className="stepper">
      {stages.map((stage, index) => {
        const Tag = stage.onSelect ? "button" : "span";
        return <li key={stage.label} data-state={stage.state} data-traversed={index < current || undefined}
          aria-current={stage.state === "current" ? "step" : undefined}>
          <Tag className="step-label" type={stage.onSelect ? "button" : undefined}
            aria-disabled={stage.reason ? true : undefined} title={stage.reason ?? stage.label}
            aria-label={stage.onSelect ? stage.label : undefined} onClick={stage.onSelect ? () => {
              setMessage(stage.reason ?? "");
              if (!stage.reason) stage.onSelect?.();
            } : undefined}>
            <i className="step-dot" aria-hidden="true" /><span className="step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className="step-name">{stage.label}</span><span className="sr-only">, {stage.state}</span>
          </Tag>
          {stage.state === "current" && <div className="step-detail"><p>{stage.title}</p><span>{stage.description}</span></div>}
        </li>;
      })}
    </ol>
    {message && stages.some(stage => stage.reason === message) && <p role="status" className="step-reason">{message}</p>}
  </nav>;
}
