import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { SourceLabel, type SourceLabelProps } from "@/components/ui/SourceLabel";

export interface PositionRow {
  readonly symbol: string;
  readonly side: "LONG" | "SHORT";
  readonly size: string;
  readonly notional: string;
  readonly entry: string;
  readonly mark: string;
  readonly unrealizedPnl: string;
  readonly pnlSign: "positive" | "negative" | "zero";
  readonly shareOfGross: string;
}

export interface PositionsTableProps {
  readonly positions: readonly PositionRow[];
  readonly source: SourceLabelProps;
}

const columns: readonly Column<PositionRow>[] = [
  { key: "symbol", label: "Market", render: row => <strong>{row.symbol}</strong> },
  { key: "side", label: "Side", render: row => {
    const Icon = row.side === "LONG" ? ArrowUpRight : ArrowDownRight;
    return <span className="chip"><Icon size={13} aria-hidden="true" />{row.side}</span>;
  } },
  { key: "size", label: "Size", numeric: true, mono: true, render: row => row.size },
  { key: "notional", label: "Notional", numeric: true, render: row => row.notional },
  { key: "entry", label: "Entry", numeric: true, render: row => row.entry },
  { key: "mark", label: "Mark", numeric: true, render: row => row.mark },
  { key: "pnl", label: "Unrealized PnL", numeric: true, render: row => <span data-sign={row.pnlSign}>{row.unrealizedPnl}</span> },
  { key: "share", label: "Share of gross", numeric: true, render: row => row.shareOfGross },
];

export function PositionsTable({ positions, source }: PositionsTableProps) {
  return (
    <Panel title="Open positions" footer={<SourceLabel {...source} />}>
      <DataTable rows={positions} columns={columns} caption="Open perpetual positions" rowKey={row => row.symbol}
        emptyText="No open positions in this snapshot." />
    </Panel>
  );
}
