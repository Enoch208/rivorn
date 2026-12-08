"use client";

import { useState } from "react";
import { formatBps } from "@rivorn/shared";
import { usd, timestamp } from "@/lib/client/format";
import type { RecordedResult } from "@/lib/recorded";

export function RecordedCard({ result }: { result: RecordedResult }) {
  const [mode, setMode] = useState<"Plan" | "Receipt">("Plan");
  const kept = usd(result.preservedAtoms);
  return <div className="lp-photo lp-recorded-photo">
    <img src="/art/water.webp" width="1120" height="1400" alt="Copper evening light reflected in dark lake water" loading="lazy" />
    <div className="lp-recorded-panel">
      <article className="lp-recorded-card" data-testid="recorded-result">
        <header><div><p className="lp-mono">Recorded lab run</p><code>{result.receiptId}</code></div>
          <span className="lp-mono">LiteSVM</span></header>
        {mode === "Plan" ? <>
          <div className="lp-kept"><p>Exposure kept vs pro-rata</p><strong>{kept}</strong></div>
          <dl className="lp-cut-values"><div><dt>Rivorn cut</dt><dd>{usd(result.rivornCutAtoms)}</dd></div>
            <div><dt>Pro-rata cut</dt><dd>{usd(result.proRataCutAtoms)}</dd></div></dl>
          <p className="lp-result-line">Same constraint, {kept} less exposure cut than pro-rata ({formatBps(result.savedBps)} less)</p>
        </> : <>
          <dl className="lp-receipt-facts"><div><dt>Recorded</dt><dd>{timestamp(result.createdAtMs)}</dd></div>
            {result.fills.map(fill => <div key={fill.symbol}><dt>{fill.side} {fill.symbol}</dt><dd>{fill.filledLots} lots · {fill.outcome}</dd></div>)}
          </dl>
          <div className="lp-receipt-hash"><p>Receipt hash</p><code>{result.receiptHash}</code></div>
        </>}
        <footer><p>{result.status} · {result.filled} of {result.orders} orders filled</p><small>{result.sourceLabel}</small></footer>
      </article>
      <div className="lp-card-toggle" role="group" aria-label="Recorded lab view">
        {(["Plan", "Receipt"] as const).map(tab => <button key={tab} type="button" aria-pressed={mode === tab} onClick={() => setMode(tab)}>{tab}</button>)}
      </div>
    </div>
  </div>;
}
