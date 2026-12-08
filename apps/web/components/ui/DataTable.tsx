import type { ReactNode } from "react";

export interface Column<Row> {
  readonly key: string;
  readonly label: string;
  readonly render: (row: Row) => ReactNode;
  readonly align?: "left" | "center" | "right";
  readonly numeric?: boolean;
  readonly mono?: boolean;
}

export interface DataTableProps<Row> {
  readonly caption: string;
  readonly columns: readonly Column<Row>[];
  readonly rows: readonly Row[];
  readonly rowKey: (row: Row, index: number) => string;
  readonly emptyText: string;
}

export function DataTable<Row>({ caption, columns, rows, rowKey, emptyText }: DataTableProps<Row>) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map(column => (
          <th key={column.key} scope="col" data-align={column.align ?? (column.numeric ? "right" : "left")}>{column.label}</th>
        ))}</tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)}>{columns.map(column => (
              <td key={column.key} data-label={column.label} className={column.mono || column.numeric ? "mono" : undefined}
                data-align={column.align ?? (column.numeric ? "right" : "left")}>
                {column.render(row)}
              </td>
            ))}</tr>
          ))}
          {rows.length === 0 && <tr><td className="empty" colSpan={columns.length}>{emptyText}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
