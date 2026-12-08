import { useId } from "react";

function Slab({ y, top }: { readonly y: number; readonly top: boolean }) {
  const right = top ? 225 : 275;
  return (
    <g transform={`translate(0 ${y})`}>
      <path d={`M0 0 H${right} V13 H0Z`} fill={top ? "#52645e" : "#37413f"} stroke="#84918a" strokeWidth=".7" />
      <path d={`M${right} 0 l103 -68 v13 l-103 68Z`} fill="#2b3533" stroke="#718079" strokeWidth=".8" />
      <path d={`M0 0 l103 -68 h${right} l-103 68Z`} fill={top ? "#738980" : "#414c48"} stroke="#a2afa7" strokeWidth="1" />
      <path d={`M4 -1 h${right - 7}`} fill="none" stroke="#c8d4ce" strokeWidth=".8" />
      {!top && <path d="M225 0 l103 -68 M225 0 v12" fill="none" stroke="#8c9c93" strokeWidth=".8" />}
    </g>
  );
}

export function ExposureDiagram() {
  const id = useId();
  const grid = id + "-grid";
  const hatch = id + "-hatch";
  return (
    <figure className="exposure-diagram" aria-label="Exposure schematic. A hatched slice lifts away from the retained position.">
      <svg viewBox="0 -28 480 300" aria-hidden="true">
        <defs>
          <pattern id={grid} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".85" fill="#aabcb3" opacity=".26" />
          </pattern>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
            <path d="M0 0v6" stroke="#bbd1be" strokeWidth="1.8" />
          </pattern>
        </defs>
        <rect y="-28" width="480" height="300" fill={`url(#${grid})`} />
        <g transform="translate(48 42) rotate(-8 190 100)">
          <g fill="none" stroke="#809188" strokeWidth=".8">
            <path opacity=".35" d="M-19 174h308l126-84 M-18 174l112-74 M-2 189l126-84 M278 186l125-84" />
            <path strokeDasharray="3 5" d="M0 159v-83 M275 159v-83 M378 91V5" />
          </g>
          <Slab y={149} top={false} />
          <Slab y={120} top={false} />
          <Slab y={91} top />
          <g stroke="#91a59a" fill="none" strokeWidth=".8" strokeDasharray="3 4">
            <path d="M236 83V45 M286 83V45 M389 15v-38" />
          </g>
          <g transform="translate(236 43)">
            <path d="M0 0h50v13H0Z" fill="#aabcae" stroke="#b5c7ba" strokeWidth=".8" />
            <path d="M50 0l103-68v13L50 13Z" fill="#5d7065" stroke="#b5c7ba" strokeWidth=".8" />
            <path d="M0 0l103-68h50L50 0Z" fill="#586d5f" stroke="#ccdbce" />
            <path d="M0 0l103-68h50L50 0Z" fill={`url(#${hatch})`} />
          </g>
        </g>
      </svg>
      <figcaption><span><i className="legend-retained" />Retained exposure</span><span><i className="legend-cut" />Reduce-only cut</span></figcaption>
    </figure>
  );
}
