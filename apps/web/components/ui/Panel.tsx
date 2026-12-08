import type { ReactNode } from "react";

export interface PanelProps {
  readonly title: string;
  readonly eyebrow?: ReactNode;
  readonly actions?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}

export function Panel({ title, eyebrow, actions, children, footer }: PanelProps) {
  return (
    <section className="panel">
      <header className="panel-heading">
        <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2></div>
        {actions}
      </header>
      {children}
      {footer && <footer className="panel-footer">{footer}</footer>}
    </section>
  );
}
