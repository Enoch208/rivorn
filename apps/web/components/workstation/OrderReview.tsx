"use client";

import { useState } from "react";
import type { CompiledOrder, MarketCondition } from "@rivorn/receipts";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { Panel } from "@/components/ui/Panel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { localEnvironment } from "@/components/ui/SourceLabel";
import type { WorkspaceResponse } from "@/lib/contracts";
import { approvalBlock, type Planned } from "@/lib/client/approval";
import { usePlanExpiry } from "@/lib/client/use-plan-expiry";
import { ActionTable } from "./ActionTable";
import { CheckList } from "./CheckList";

const conditions = [
  { value: "AS_PLANNED", label: "As planned" },
  { value: "TOP_OF_BOOK_PULLED", label: "Top of book pulled (adverse move)" },
] as const;

function Instruction({ order }: { readonly order: CompiledOrder }) {
  const packet = order.inspection.find(check => check.id === "packet");
  return <section className="instruction flow">
    <h3 className="group-title">{order.symbol} · {order.side} · {order.instruction}</h3>
    <dl className="review-metadata code-card">
      <div><dt>Program ID</dt><dd className="mono">{order.programId}</dd></div>
      <div><dt>Decoded packet</dt><dd className="mono">{packet?.detail || "Packet inspection unavailable."}</dd></div>
    </dl>
    <Disclosure summary="Instruction accounts">
      <ul className="account-list">{order.accounts.map((meta, index) => <li key={index}>
        <code>{meta.address}</code><span>{meta.signer ? "Signer" : "Non-signer"} · {meta.writable ? "Writable" : "Read-only"}</span>
      </li>)}</ul>
    </Disclosure>
    <Disclosure summary={order.inspectionPassed ? "Order inspection passed" : "Order inspection failed"} open={!order.inspectionPassed}>
      <CheckList checks={order.inspection} />
    </Disclosure>
  </section>;
}

interface Props {
  readonly workspace: WorkspaceResponse;
  readonly prepared: Planned;
  readonly completed: boolean;
  readonly onApprove: (confirmed: boolean, condition: MarketCondition) => void;
  readonly onRecompute: () => void;
}

export function OrderReview({ workspace, prepared, completed, onApprove, onRecompute }: Props) {
  const { plan, orders, ordersNote } = prepared.response;
  const live = workspace.mode === "LIVE_READ_ONLY";
  const [confirmed, setConfirmed] = useState(live && completed);
  const [condition, setCondition] = useState<MarketCondition>("AS_PLANNED");
  const seconds = usePlanExpiry(plan.expiresAtMs);
  const completionNote = live ? "This order set is already approved for simulation." : "An execution result already exists for this plan.";
  const reason = approvalBlock(workspace, prepared) ?? (completed ? completionNote : !seconds ? "Plan expired; recompute" : undefined);
  return <Panel title="Review reduce-only orders" eyebrow="Approval">
    <div className="flow">
      <dl className="review-metadata">
        <div><dt>Trader account</dt><dd className="mono">{workspace.snapshot.account.traderAccount}</dd></div>
        <div><dt>Environment</dt><dd>{live ? "Solana mainnet · unsigned simulation" : localEnvironment}</dd></div>
        <div><dt>Plan ID</dt><dd className="mono">{plan.id}</dd></div>
        <div><dt>Plan expiry</dt><dd className="mono">{seconds ? seconds + " s remaining" : "Plan expired; recompute"}</dd></div>
      </dl>
      <ActionTable snapshot={prepared.inputs.snapshot} actions={plan.actions} />
      <p className="helper">{live ? "Approval allows an unsigned simulation of these exact sizes and price limits. Each order is checked independently." : ordersNote}</p>
      {orders.map(order => <Instruction key={order.index} order={order} />)}
      <div className="approval-box flow">
        {!live && <div><h3 className="group-title">Market at send time</h3>
          <fieldset disabled={Boolean(reason)}><SegmentedControl<MarketCondition> label="Market at send time" options={conditions} value={condition}
            onChange={value => { setConfirmed(false); setCondition(value); }} /></fieldset>
        </div>}
        <label className="confirmation"><input data-testid="approve-confirm" type="checkbox" checked={confirmed} disabled={Boolean(reason)}
          onChange={event => setConfirmed(event.target.checked)} />{live ? "I approve this exact reduce-only order set for mainnet simulation"
            : "I approve this exact reduce-only order set in the local sandbox"}</label>
        <div className="actions">
          <Button testId="approve" onClick={() => onApprove(confirmed, condition)} disabledReason={reason ?? (!confirmed ? "Confirm the exact order set to approve." : undefined)}>
            Approve order set
          </Button>
          {(!seconds || completed) && <Button testId="recompute" variant="secondary" onClick={onRecompute}>Recompute</Button>}
        </div>
      </div>
    </div>
  </Panel>;
}
