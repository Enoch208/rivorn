"use client";

import { useId } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { NumberField } from "@/components/ui/NumberField";
import { Panel } from "@/components/ui/Panel";

export interface ScenarioDraft {
  readonly id: string;
  readonly label: string;
  readonly shocks: Readonly<Record<string, string>>;
}

export interface ScenarioEditorProps {
  readonly scenarios: readonly ScenarioDraft[];
  readonly symbols: readonly string[];
  readonly onChange: (scenarios: readonly ScenarioDraft[]) => void;
  readonly errors?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export function ScenarioEditor({ scenarios, symbols, onChange, errors }: ScenarioEditorProps) {
  const prefix = useId();
  function addScenario() {
    let index = 1;
    while (scenarios.some(row => row.id === "scenario-" + index)) index++;
    onChange([...scenarios, { id: "scenario-" + index, label: "", shocks: Object.fromEntries(symbols.map(symbol => [symbol, ""])) }]);
  }
  function updateScenario(changed: ScenarioDraft) {
    onChange(scenarios.map(row => row.id === changed.id ? changed : row));
  }
  return (
    <Panel title="Price shocks" eyebrow="Stress scenarios" actions={
      <Button variant="secondary" onClick={addScenario} disabledReason={scenarios.length >= 4 ? "Four scenarios selected." : symbols.length ? undefined : "Load positions to add a scenario."}>
        <Plus size={14} aria-hidden="true" />Add scenario
      </Button>
    }>
      <p className="helper">Enter shocks in basis points. Leave a market blank to keep its price unchanged.</p>
      {scenarios.length === 0 && <p className="empty">No stress scenarios selected.</p>}
      {scenarios.map(scenario => (
        <fieldset className="scenario-row" key={scenario.id}>
          <legend className="sr-only">{scenario.label || "Untitled scenario"}</legend>
          <label className="field"><span>Scenario name</span>
            <input className="text-input" aria-invalid={Boolean(errors?.[scenario.id]?.label)} aria-describedby={errors?.[scenario.id]?.label ? prefix + scenario.id : undefined}
              value={scenario.label} onChange={event => updateScenario({ ...scenario, label: event.target.value })} />
            {errors?.[scenario.id]?.label && <span className="error" id={prefix + scenario.id}>{errors[scenario.id].label}</span>}
          </label>
          {symbols.map(symbol => <NumberField key={symbol} label={symbol + " shock"} unit="bps" value={scenario.shocks[symbol] ?? ""}
            error={errors?.[scenario.id]?.[symbol]}
            onChange={value => updateScenario({ ...scenario, shocks: { ...scenario.shocks, [symbol]: value } })} />)}
          <Button variant="ghost" label={"Remove " + (scenario.label || "untitled scenario")}
            onClick={() => onChange(scenarios.filter(row => row.id !== scenario.id))}><X size={15} aria-hidden="true" />Remove</Button>
        </fieldset>
      ))}
    </Panel>
  );
}
