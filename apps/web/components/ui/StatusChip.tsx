import { CircleCheck, TriangleAlert, OctagonX, Minus, Info } from "lucide-react";

export type Tone = "meets" | "uncertain" | "breach" | "neutral" | "info";

export interface StatusChipProps {
  readonly tone: Tone;
  readonly children: string;
}

const icons = { meets: CircleCheck, uncertain: TriangleAlert, breach: OctagonX, neutral: Minus, info: Info };

export function StatusChip({ tone, children }: StatusChipProps) {
  const Icon = icons[tone];
  return <span className="chip" data-tone={tone}><Icon size={13} aria-hidden="true" />{children}</span>;
}
