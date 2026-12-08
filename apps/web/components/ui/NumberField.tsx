"use client";

import { useId } from "react";

export interface NumberFieldProps {
  readonly label: string;
  readonly value: string;
  readonly unit: string;
  readonly helper?: string;
  readonly error?: string;
  readonly onChange: (value: string) => void;
}

export function NumberField({ label, value, unit, helper, error, onChange }: NumberFieldProps) {
  const id = useId();
  const descriptions = [helper && id + "-help", error && id + "-error"].filter(Boolean).join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="number-input" data-invalid={Boolean(error)}>
        <input id={id} type="text" inputMode="decimal" className="mono" value={value} aria-invalid={Boolean(error)}
          aria-describedby={[id + "-unit", descriptions].join(" ").trim()} onChange={event => onChange(event.target.value)} />
        <span id={id + "-unit"}>{unit}</span>
      </div>
      {helper && <p id={id + "-help"} className="helper">{helper}</p>}
      {error && <p id={id + "-error"} className="error" role="alert">{error}</p>}
    </div>
  );
}
