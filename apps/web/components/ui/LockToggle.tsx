"use client";

import { LockKeyhole, LockKeyholeOpen } from "lucide-react";

export interface LockToggleProps {
  readonly symbol: string;
  readonly locked: boolean;
  readonly onChange: (locked: boolean) => void;
}

export function LockToggle({ symbol, locked, onChange }: LockToggleProps) {
  const Icon = locked ? LockKeyhole : LockKeyholeOpen;
  return (
    <button data-testid={"lock-" + symbol} className="lock-toggle" type="button" role="switch" aria-checked={locked}
      aria-label={symbol + " position lock"} onClick={() => onChange(!locked)}>
      <Icon size={15} aria-hidden="true" /><span>{symbol}</span>
      <span className="helper">{locked ? "Locked" : "Unlocked"}</span>
      <span className="switch-track" aria-hidden="true"><span /></span>
    </button>
  );
}
