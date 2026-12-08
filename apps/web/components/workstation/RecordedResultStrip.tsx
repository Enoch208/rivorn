import { formatBps, formatUsd, toBig } from "@rivorn/shared";
import { ReceiptText } from "lucide-react";
import type { RecordedResult } from "@/lib/recorded";

export function RecordedResultStrip({ result }: { readonly result: RecordedResult }) {
  const usd = (atoms: string) => formatUsd(toBig(atoms));
  return (
    <section className="recorded-result" aria-labelledby="recorded-result-title" data-testid="recorded-result">
      <p className="eyebrow" id="recorded-result-title"><ReceiptText size={14} aria-hidden="true" />Recorded lab run · <span className="mono">{result.receiptId}</span></p>
      <p className="recorded-headline">Same constraint, {usd(result.preservedAtoms)} less exposure cut than pro-rata ({formatBps(result.savedBps)} less)</p>
      <dl className="recorded-facts">
        <div><dt>Rivorn cut</dt><dd>{usd(result.rivornCutAtoms)}</dd></div>
        <div><dt>Pro-rata cut</dt><dd>{usd(result.proRataCutAtoms)}</dd></div>
        <div><dt>Execution</dt><dd>{result.status} · {result.filled} of {result.orders} orders filled</dd></div>
        <div><dt>Where</dt><dd>{result.sourceLabel}</dd></div>
      </dl>
    </section>
  );
}
