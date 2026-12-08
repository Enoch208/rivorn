export type Tone = "meets" | "uncertain" | "breach" | "neutral" | "info";

export interface StatusChipProps {
  readonly tone: Tone;
  readonly children: string;
}

export function StatusChip({ tone, children }: StatusChipProps) {
  return <span className="chip" data-tone={tone}><i className="status-dot" aria-hidden="true" />{children}</span>;
}
