import { Check, Plus } from "lucide-react";
import { SimulationRequestSchema, SimulationResponseSchema } from "@/lib/simulation-contract";
import { LabLink, LiveLink } from "./Links";

const checks = [
  ["Mainnet read-only", "Read the current cross-margin account and Phoenix order books."],
  ["No private keys, ever", "Start with a public Solana account authority."],
  ["Unsigned simulation, never broadcast", "Inspect each order against a mainnet bank state."],
  ["Real Phoenix program binaries", "Execute the recovery lab order set locally in LiteSVM."],
  ["Replayable receipts", "Rebuild the lab and check its fills and post-state."],
];

export function CheckIt() {
  const fields = SimulationRequestSchema.keyof().enum;
  const response = SimulationResponseSchema.keyof().enum;
  return <section className="lp-check lp-border"><div className="lp-split lp-shell">
    <div className="lp-section-copy">
      <h2>Check it yourself</h2>
      <ul className="lp-checklist">{checks.map(([title, body]) => <li key={title}>
        <i><Check size={12} strokeWidth={2.5} aria-hidden="true" /></i>
        <div><h3>{title}</h3><p>{body}</p></div>
      </li>)}</ul>
      <div className="lp-actions"><LiveLink /><LabLink /></div>
    </div>
    <div className="lp-photo lp-code-photo">
      <img src="/art/ridge.webp" width="1120" height="1400" alt="Snow-covered alpine peaks catching the last light at dusk" loading="lazy" />
      <div className="lp-code-stack">
        <div className="lp-code-card"><p className="lp-code-head">// SIMULATE</p>
          <div className="lp-endpoint"><span>POST</span><code>/api/accounts/simulate</code></div>
        </div>
        <div className="lp-code-card"><p className="lp-code-head">// REQUEST</p>
          <pre><code><span className="lp-code-muted">const </span>body = SimulationRequestSchema.parse({"{"}{"\n"}
            {"  "}<b>{fields.authority}</b>: account.authority,{"\n"}
            {"  "}<b>{fields.reductions}</b>: plan.actions,{"\n"}{"})"}{"\n\n"}
            <span className="lp-code-muted">await </span>request({"\n"}
            {'  '}<strong>"/api/accounts/simulate"</strong>,{"\n"}
            {"  SimulationResponseSchema, body\n)"}</code></pre>
        </div>
        <details className="lp-code-card lp-response"><summary className="lp-code-head">// RESPONSE <Plus size={14} /></summary>
          <p><code>{response.snapshotSlot}</code> records the account read. <code>{response.orders}</code> contains each independent simulation verdict and its returned post-state when available.</p>
        </details>
      </div>
    </div>
  </div></section>;
}
