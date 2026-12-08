import type { CompiledOrder } from "@rivorn/receipts";
import { StatusChip } from "@/components/ui/StatusChip";

export function CheckList({ checks }: { readonly checks: Readonly<CompiledOrder["inspection"]> }) {
  if (!checks.length) return <p className="empty">No inspection checks returned.</p>;
  return <ul className="checklist">{checks.map(check => <li key={check.id}>
    <div>{check.label}<p className="helper">{check.detail}</p></div>
    <StatusChip tone={check.passed ? "meets" : "breach"}>{check.passed ? "Pass" : "Fail"}</StatusChip>
  </li>)}</ul>;
}
