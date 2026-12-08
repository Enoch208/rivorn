import { ArrowRight } from "lucide-react";

export const liveHref = "/inspect?example=1";

export function LiveLink({ testId }: { testId?: string }) {
  return <a className="lp-pill lp-primary" href={liveHref} data-testid={testId}>
    Try a live account <ArrowRight size={15} aria-hidden="true" />
  </a>;
}

export function LabLink({ testId }: { testId?: string }) {
  return <a className="lp-pill" href="/lab" data-testid={testId}>Open recovery lab</a>;
}

export function Brand() {
  return <a className="lp-brand" href="/" aria-label="Rivorn home">
    <img src="/icon.svg" alt="" width="32" height="32" /><span>Rivorn</span>
  </a>;
}
