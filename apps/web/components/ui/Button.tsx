import { Children, useId, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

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
  const name = label ?? (Children.toArray(children).filter(child => typeof child === "string").join("").trim() || undefined);
  return (
    <span className="button-field">
      <button data-testid={testId} className={`button button-${variant}`} type={type} onClick={onClick} disabled={Boolean(reason)}
        aria-busy={loading || undefined} aria-describedby={reason ? id : undefined} aria-label={name}>
        {children}{variant === "primary" && <ArrowRight size={14} strokeWidth={1.5} className="primary-arrow" aria-hidden="true" />}
      </button>
      {reason && <span className="helper button-reason" id={id}>{reason}</span>}
    </span>
  );
}
