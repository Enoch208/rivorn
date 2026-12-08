import { useId, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

export interface ButtonProps {
  readonly testId?: string;
  readonly children: ReactNode;
  readonly variant?: "primary" | "secondary" | "ghost" | "danger";
  readonly loading?: boolean;
  readonly disabledReason?: string;
  readonly onClick?: () => void;
  readonly type?: "button" | "submit" | "reset";
  readonly label?: string;
}

export function Button({ children, variant = "primary", loading, disabledReason, onClick, type = "button", label, testId }: ButtonProps) {
  const id = useId();
  const reason = disabledReason || (loading ? "Working…" : undefined);
  return (
    <span className="button-field">
      <button data-testid={testId} className={`button button-${variant}`} type={type} onClick={onClick} disabled={Boolean(reason)}
        aria-busy={loading || undefined} aria-describedby={reason ? id : undefined} aria-label={label}>
        {loading && <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />}
        {children}
      </button>
      {reason && <span className="helper button-reason" id={id}>{reason}</span>}
    </span>
  );
}
