import type { Snapshot } from "@rivorn/phoenix-adapter";
import type { Reduction } from "@rivorn/risk-core";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { marketFormat, usd } from "@/lib/client/format";

export function ActionTable({ actions, snapshot }: { readonly actions: readonly Reduction[]; readonly snapshot: Snapshot }) {
  const columns: readonly Column<Reduction>[] = [
    { key: "symbol", label: "Market", render: row => <strong>{row.symbol}</strong> },
    { key: "side", label: "Side", render: row => row.side },
    { key: "size", label: "Size (units)", numeric: true, render: row => marketFormat(snapshot, row.symbol).units(row.baseLots) },
    { key: "limit", label: "Price limit", numeric: true, render: row => marketFormat(snapshot, row.symbol).price(row.priceLimitTicks) },
    { key: "fill", label: "Expected fill", numeric: true, render: row => marketFormat(snapshot, row.symbol).price(row.expectedFillPriceTicks) },
    { key: "notional", label: "Notional at mark", numeric: true, render: row => usd(row.notionalAtMarkAtoms) },
    { key: "fee", label: "Fee", numeric: true, render: row => usd(row.feeAtoms) },
    { key: "cost", label: "Cost", numeric: true, render: row => usd(row.costAtoms) },
  ];
  return <DataTable rows={actions} columns={columns} rowKey={row => row.symbol} caption="Planned reduce-only actions"
    emptyText="No reduce-only actions in this plan." />;
}
