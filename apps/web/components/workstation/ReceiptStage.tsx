"use client";

import { useEffect, useRef, useState } from "react";
import { formatUsd, toBig } from "@rivorn/shared";
import type { Receipt } from "@rivorn/receipts";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { StatusChip } from "@/components/ui/StatusChip";
import { API_ROUTES, VerifyResponseSchema, type VerifyResponse } from "@/lib/contracts";
import { request, errorMessage } from "@/lib/client/http";
import { surplusRows } from "@/lib/client/surplus";
import { ReceiptView } from "./ReceiptView";
import { SurplusChart } from "./SurplusChart";
import { CheckList } from "./CheckList";

function download(receipt: Receipt) {
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `rivorn-receipt-${receipt.receiptId}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReceiptStage({ receipt }: { readonly receipt: Receipt }) {
  const [result, setResult] = useState<VerifyResponse>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function verify() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setResult(undefined);
    setError("");
    try {
      const replay = await request(API_ROUTES.verify, VerifyResponseSchema, { receipt }, controller.signal);
      if (!controller.signal.aborted) setResult(replay);
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorMessage(cause));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  const { inputs, plan, execution } = receipt;
  const rows = surplusRows(inputs.scenarios, plan.before, plan.projectedAfter, execution.observedAfter);
  const value = (atoms?: bigint) => atoms === undefined ? undefined : formatUsd(atoms, { signed: true });
  const hashes = [
    { label: "Receipt hash", value: receipt.receiptHash, testId: "receipt-hash" },
    { label: "Snapshot hash", value: inputs.snapshotHash },
    { label: "Plan hash", value: receipt.planHash },
    { label: "Execution hash", value: receipt.executionHash },
    ...inputs.programs.map(program => ({ label: program.file + " SHA-256", value: program.sha256 })),
  ];
  const violations = execution.observedAfter.filter(s => !s.meetsPolicy).map(s =>
    (inputs.scenarios.find(row => row.id === s.scenarioId)?.label ?? s.scenarioId) + " does not meet the selected policy.");
  const complete = inputs.scenarios.every(s => execution.observedAfter.some(row => row.scenarioId === s.id));
  return <>
    <ReceiptView jsonExcerpt={JSON.stringify({
      schemaVersion: receipt.schemaVersion, receiptId: receipt.receiptId,
      execution: {
        planId: execution.planId, environment: execution.environment, status: execution.status,
        observedGrossReducedAtoms: execution.observedGrossReducedAtoms, observedFeeAtoms: execution.observedFeeAtoms,
        observedMeetsPolicy: execution.observedMeetsPolicy,
      },
    }, null, 2)} scenarios={rows.map(row => ({ ...row, before: value(row.before) ?? "Unavailable", projected: value(row.projected), observed: value(row.observed) }))}
      residualViolations={complete || violations.length ? violations : null} hashes={hashes} verificationCommand={receipt.verification.command} onDownload={() => download(receipt)} />
    <SurplusChart scenarios={rows} bufferAtoms={toBig(inputs.policy.minStressBufferAtoms)} />
    <Panel title="Server replay" actions={<Button testId="verify-receipt" onClick={verify} loading={pending}>Verify receipt (server replay)</Button>}>
      <p className="helper">{receipt.verification.note}</p>
      {pending && <p role="status">Rebuilding the local sandbox and replaying the receipt…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {result && <div data-testid="verify-result" role="status">
        <div className="inline"><StatusChip tone={result.passed ? "meets" : "breach"}>{result.passed ? "Verification passed" : "Verification failed"}</StatusChip>
          <span className="helper mono">Replay {result.replayMs.toFixed(1)} ms</span></div>
        <CheckList checks={result.checks} />
      </div>}
    </Panel>
  </>;
}
