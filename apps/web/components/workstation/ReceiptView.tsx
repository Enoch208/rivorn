import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Disclosure } from "@/components/ui/Disclosure";
import { Panel } from "@/components/ui/Panel";
import { StatusChip } from "@/components/ui/StatusChip";
import { localEnvironment } from "@/components/ui/SourceLabel";
import { CopyHash } from "./CopyHash";

export interface ReceiptScenario {
  readonly id: string;
  readonly label: string;
  readonly before: string;
  readonly projected?: string;
  readonly observed?: string;
}

export interface ReceiptHash {
  readonly testId?: string;
  readonly label: string;
  readonly value: string;
}

export interface ReceiptViewProps {
  readonly scenarios: readonly ReceiptScenario[];
  readonly residualViolations: readonly string[] | null;
  readonly hashes: readonly ReceiptHash[];
  readonly jsonExcerpt: string;
  readonly verificationCommand?: string;
  readonly onDownload?: () => void;
  readonly downloadDisabledReason?: string;
}

const columns: readonly Column<ReceiptScenario>[] = [
  { key: "label", label: "Scenario", render: row => row.label },
  { key: "before", label: "Before", numeric: true, render: row => row.before },
  { key: "projected", label: "Projected", numeric: true, render: row => <span data-ink="uncertain">{row.projected ?? "Unavailable"}</span> },
  { key: "observed", label: "Observed", numeric: true, render: row => row.observed ?? "Not observed" },
];

export function ReceiptView({ scenarios, residualViolations, hashes, jsonExcerpt, verificationCommand, onDownload, downloadDisabledReason }: ReceiptViewProps) {
  return (
    <Panel title="Recovery receipt" eyebrow="Execution evidence" actions={
      <Button testId="download-receipt" variant="secondary" onClick={onDownload} disabledReason={downloadDisabledReason || (!onDownload ? "Receipt JSON is unavailable." : undefined)}>
        <Download size={14} aria-hidden="true" />Download receipt JSON
      </Button>
    } footer={<p className="helper">{localEnvironment}</p>}>
      <div className="flow">
        <div><h3 className="group-title">Maintenance surplus by scenario</h3>
          <DataTable columns={columns} rows={scenarios} caption="Before, projected and observed maintenance surplus" rowKey={row => row.id}
            emptyText="No scenario results in this receipt." /></div>
        <div><h3 className="group-title">Residual violations</h3>
          {residualViolations === null ? <StatusChip tone="uncertain">Post-state check unavailable</StatusChip> :
            residualViolations.length === 0 ? <StatusChip tone="meets">No residual violations reported</StatusChip> :
            <ul className="reason-list" data-ink="breach">{residualViolations.map((item, index) => <li key={index}>{item}</li>)}</ul>}
        </div>
        <Disclosure summary="Evidence hashes" open>
          {hashes.length === 0 && <p className="empty">No hashes in this receipt.</p>}
          <dl className="hashes code-card">{hashes.map(hash => <div key={hash.label}><dt>{hash.label}</dt>
            <dd><code data-testid={hash.testId}>{hash.value}</code><CopyHash {...hash} /></dd></div>)}</dl>
        </Disclosure>
        <Disclosure summary="Receipt JSON excerpt">
          <div className="code-card"><h3 className="code-label">Receipt JSON excerpt</h3><pre className="command"><code>{jsonExcerpt}</code></pre></div>
        </Disclosure>
        <div className="code-card"><h3 className="code-label">Verification command</h3>
          {verificationCommand ? <pre className="command"><code>{verificationCommand}</code></pre> :
            <p className="empty">No verification command available.</p>}
        </div>
      </div>
    </Panel>
  );
}
