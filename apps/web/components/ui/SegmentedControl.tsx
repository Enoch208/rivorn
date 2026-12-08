"use client";

import { useId } from "react";

export interface SegmentedControlProps<Value extends string> {
  readonly label: string;
  readonly options: readonly { readonly value: Value; readonly label: string }[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
}

export function SegmentedControl<Value extends string>({ label, options, value, onChange }: SegmentedControlProps<Value>) {
  const name = useId();
  return (
    <fieldset className="segmented"><legend className="sr-only">{label}</legend>
      {options.map(option => (
        <label key={option.value}>
          <input className="sr-only" type="radio" name={name} checked={value === option.value}
            value={option.value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
