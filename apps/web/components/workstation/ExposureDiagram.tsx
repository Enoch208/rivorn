import { useId } from "react";
import { formatBps } from "@rivorn/shared";
import type { WorkspaceResponse } from "@/lib/contracts";

type PlatePosition = Pick<WorkspaceResponse["positions"][number], "symbol" | "side" | "shareOfGrossBps">;

function Plate({ y, width, hatch, signal }: { readonly y: number; readonly width?: number; readonly hatch: string; readonly signal: string }) {
  const filledWidth = width === undefined ? undefined : 80 * width / 10_000;
  return <g transform={`translate(180 ${y})`} stroke="var(--color-muted)" strokeWidth=".8" strokeLinejoin="round">
    <path d="m-100 52 100 52 100-52v6l-100 52-100-52z" fill="var(--color-page)" />
    <path d="M0 104v6" />
    <g transform="matrix(1 .52 -1 .52 0 0)">
      <rect width="100" height="100" fill="var(--color-page)" />
      <rect x="5" y="5" width="90" height="90" fill="none" stroke="var(--color-faint)" />
      <path d="M10 12h50m-50 5h27m-27 6h12" fill="none" stroke="var(--color-faint)" />
      <rect x="10" y="37" width="80" height="45" fill="none" stroke="var(--color-faint)" />
      {filledWidth !== undefined && <g>
        <rect x="10" y="37" width={filledWidth} height="45" fill={`url(#${hatch})`} stroke="none" />
        <path d={`M${10 + filledWidth} 37v45`} stroke={signal} />
      </g>}
      <path d="M10 87h8m3 0h3m3 0h3m51-74h9m-6 6h6" fill="none" />
    </g>
  </g>;
}

export function ExposureDiagram({ positions }: { readonly positions?: readonly PlatePosition[] }) {
  const id = useId();
  const dot = id + "-dot";
  const hatch = id + "-etch";
  const signals = ["var(--color-teal)", "var(--color-amber)", "var(--color-pink)"];
  const rows = positions?.map(position => ({
    label: position.symbol + " · " + position.side,
    detail: formatBps(position.shareOfGrossBps), width: position.shareOfGrossBps,
  })) ?? [
    { label: "Reduce-only cut", detail: "", width: undefined },
    { label: "Retained exposure", detail: "", width: undefined },
  ];
  if (!rows.length) return null;
  const height = 132 + rows.length * 48;
  return <figure className="exposure-plates">
    <svg className="exposure-grid" aria-hidden="true" width="100%" height="100%">
      <defs><pattern id={dot} width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="8" cy="8" r=".85" fill="var(--color-border)" />
      </pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${dot})`} />
    </svg>
    <svg className="exposure-art" viewBox={`46 0 ${positions ? 358 : 400} ${height}`} role="img" aria-labelledby={id + "-title " + id + "-desc"}>
      <title id={id + "-title"}>{positions ? "Share of gross exposure by position" : "Reduce-only exposure schematic"}</title>
      <desc id={id + "-desc"}>{rows.map(row => [row.label, row.detail].filter(Boolean).join(" ")).join(". ")}</desc>
      <defs>
        <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0v4" stroke="var(--color-secondary)" strokeWidth="1.1" /></pattern>
      </defs>
      {rows.map((row, index) => {
        const y = 24 + index * 48;
        const signal = signals[index % signals.length];
        return <g key={row.label}>
          <Plate y={y} width={row.width} hatch={hatch} signal={signal} />
          <path d={`M275 ${y + 51}l19-12h13`} fill="none" stroke="var(--color-muted)" strokeWidth=".8" />
          <circle cx="312" cy={y + 39} r="2.5" fill={signal} />
          <text x="320" y={y + 42}>{row.label}</text>
          {row.detail && <text x="320" y={y + 56} className="plate-share">{row.detail}</text>}
        </g>;
      }).reverse()}
    </svg>
    {positions && <figcaption>Share of gross exposure</figcaption>}
  </figure>;
}
