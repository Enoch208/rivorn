import type { Snapshot } from "@rivorn/phoenix-adapter";
import type { OrderExecution } from "@rivorn/receipts";
import type { Reduction } from "@rivorn/risk-core";
import { Panel } from "@/components/ui/Panel";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { marketFormat, usd } from "@/lib/client/format";

type Fill = OrderExecution["fills"][number];
const columns: readonly Column<Fill>[] = [
  { key: "lots", label: "Base lots", mono: true, numeric: true, render: fill => fill.baseLots },
  { key: "price", label: "Price ticks", mono: true, numeric: true, render: fill => fill.priceTicks },
  { key: "quote", label: "Quote atoms", mono: true, numeric: true, render: fill => fill.quoteAtoms },
];

export function FillEvidence({ item, action, snapshot }: {
  readonly item: OrderExecution;
  readonly action?: Reduction;
  readonly snapshot: Snapshot;
}) {
  const market = marketFormat(snapshot, item.order.symbol);
  return <Panel title={item.order.symbol + " fill evidence"} eyebrow={item.outcome}>
    <dl className="facts">
      <div><dt>Filled / requested lots</dt><dd>{item.filledLots} / {action?.baseLots ?? "Unavailable"}</dd></div>
      <div><dt>Average / expected fill price</dt><dd>{item.averagePriceTicks === null ? "No observed price" : market.price(item.averagePriceTicks)} / {market.price(item.expectedFillPriceTicks)}</dd></div>
      <div><dt>Taker fee / expected fee</dt><dd>{usd(item.takerFeeAtoms)} / {usd(item.expectedFeeAtoms)}</dd></div>
      <div><dt>Position before → after (base lots)</dt><dd>{item.positionBeforeLots} → {item.positionAfterLots}</dd></div>
    </dl>
    <DataTable rows={item.fills} columns={columns} rowKey={(_, index) => String(index)} caption={item.order.symbol + " decoded fills"} emptyText="No fills observed for this order." />
  </Panel>;
}
