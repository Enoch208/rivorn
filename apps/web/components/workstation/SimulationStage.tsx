import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { Panel } from "@/components/ui/Panel";
import { StatusChip } from "@/components/ui/StatusChip";
import type { Planned } from "@/lib/client/approval";
import { orderEvidence } from "@/lib/client/simulation";
import { usePlanExpiry } from "@/lib/client/use-plan-expiry";
import type { SimulationResponse } from "@/lib/simulation-contract";
import { ActionTable } from "./ActionTable";

interface Props {
  readonly prepared: Planned;
  readonly evidence?: SimulationResponse;
  readonly pending: boolean;
  readonly onSimulate: () => void;
}

function ApprovedOrders({ prepared, pending, onSimulate }: Omit<Props, "evidence">) {
  const { plan } = prepared.response;
  const seconds = usePlanExpiry(plan.expiresAtMs);
  return <Panel title="Approved order set" eyebrow={<code className="identifier">{plan.id}</code>}>
    <div className="flow">
      <ActionTable actions={plan.actions} snapshot={prepared.inputs.snapshot} />
      <p className="helper">Check each order separately against the live Phoenix program. The RPC simulates unsigned orders without broadcasting them.</p>
      <div className="actions">
        <Button testId="simulate" onClick={onSimulate} loading={pending} disabledReason={!seconds && !pending ? "Plan expired. Read the account again." : undefined}>
          Simulate on Solana mainnet
        </Button>
        {!seconds && !pending && <a className="button button-secondary" href={"/inspect?authority=" + prepared.inputs.snapshot.account.authority}>Read live account again</a>}
      </div>
      {pending && <p role="status">Waiting for the Solana mainnet simulation…</p>}
    </div>
  </Panel>;
}

export function SimulationStage({ prepared, evidence, pending, onSimulate }: Props) {
  if (!evidence) return <ApprovedOrders prepared={prepared} pending={pending} onSimulate={onSimulate} />;
  return <Panel title="Order simulation results" eyebrow={<code className="identifier">{prepared.response.plan.id}</code>}>
    <p>Accepted means Phoenix would accept the order against the mainnet state at its displayed slot. Each order was simulated independently.
      No orders were executed. Later fills can differ.</p>
    <p className="helper">Positions before simulation are from Phoenix account snapshot slot {evidence.snapshotSlot}.</p>
    <ol className="simulation-orders">{evidence.orders.map(order => {
      const row = orderEvidence(prepared.inputs.snapshot, evidence.snapshotPositions, order);
      return <li key={order.symbol}>
        <div className="simulation-row">
          <h3><span className="eyebrow">{order.side}</span> {order.symbol}</h3>
          <dl className="simulation-values">
            <div><dt>Order size</dt><dd>{row.size}</dd></div>
            <div><dt>Position before</dt><dd>{row.before}</dd></div>
            <div><dt>Simulated position after</dt><dd>{row.after}</dd></div>
            <div><dt>Compute units</dt><dd>{order.computeUnits ?? "Unavailable"}</dd></div>
          </dl>
          <div className="simulation-verdict">
            <StatusChip tone={order.status === "accepted" ? "meets" : "breach"}>{order.status === "accepted" ? "Accepted" : "Rejected"}</StatusChip>
            {row.rejection && <p className="mono">{row.rejection}</p>}
          </div>
        </div>
        <p className="helper">Solana mainnet simulateTransaction · unsigned · not broadcast · slot {order.slot}</p>
        <Disclosure summary={order.symbol + " program log excerpt"}>
          {order.logs.length ? <div className="code-card"><p className="code-label">Program log</p><pre className="command">{order.logs.join("\n")}</pre></div> : <p className="helper">The RPC returned no logs.</p>}
        </Disclosure>
      </li>;
    })}</ol>
  </Panel>;
}
