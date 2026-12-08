import type { WorkspaceFlow } from "@/lib/client/use-workspace";
import { PolicyPanel } from "./PolicyPanel";
import { ScenarioEditor } from "./ScenarioEditor";

export function StressStage({ flow, symbols, scenarioSymbols }: { readonly flow: WorkspaceFlow; readonly symbols: readonly string[]; readonly scenarioSymbols: readonly string[] }) {
  const { draft, valid } = flow;
  return <fieldset disabled={Boolean(flow.pending)} className="flow">
    <legend className="sr-only">Planning inputs</legend>
    <ScenarioEditor scenarios={draft.scenarios} symbols={scenarioSymbols} errors={valid.scenarioErrors}
      onChange={scenarios => flow.edit({ ...draft, scenarios })} />
    <PolicyPanel values={draft.policy} errors={valid.policyErrors}
      locks={symbols.map(symbol => ({ symbol, locked: draft.locks.includes(symbol) }))}
      onChange={policy => flow.edit({ ...draft, policy })} onLockChange={flow.lock}
      onGenerate={flow.generate} loading={flow.pending === "plan"} disabledReason={valid.reason} />
  </fieldset>;
}
