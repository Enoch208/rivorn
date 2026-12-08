import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export interface DisclosureProps {
  readonly summary: string;
  readonly children: ReactNode;
  readonly open?: boolean;
}

export function Disclosure({ summary, children, open }: DisclosureProps) {
  return (
    <details className="disclosure" open={open}>
      <summary>{summary}<ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="disclosed">{children}</div>
    </details>
  );
}
