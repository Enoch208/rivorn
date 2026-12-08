import { useId } from "react";
import { steps } from "./steps";

const positions = [
  [330, 421, 513, 606],
  [317, 605, 770, 835],
  [83, 335, 653, 744],
  [-17, 85, 404, 666],
  [-68, 44, 155, 482],
];

const leads = [
  "M275 1v-137l-43-33h-4M412 -29v-85l53-28h9",
  "M264 28v-167l-39-30h-5M436 -18v-89l52-35",
  "M286 -2v-131l-48-36h-6M429 -8v-102l48-32",
  "M270 22v-156l-45-35h-4M444 29v-139l38-32",
];

const descriptions = [
  "A portfolio plate with position rows and a maintenance margin gauge.",
  "A plan plate with reduction bars and a hatched band for the exposure cut.",
  "A Phoenix engine chip surrounded by a grid of pins.",
  "A receipt plate with checked fill rows and a barcode strip.",
];

function Portfolio() {
  return <>
    <path d="M10 11H190V39H10ZM10 49H117V153H10ZM126 49H190V153H126ZM10 163H190V189H10Z" />
    <text x="17" y="29">PORTFOLIO</text>
    {["SOL", "BTC", "ETH"].map((symbol, i) => <g key={symbol} transform={`translate(17 ${70 + i * 32})`}>
      <text y="3">{symbol}</text>
      <path d="M34 0h34m5 0h11M0 14h93" />
    </g>)}
    <path d="M136 111a22 22 0 0 1 44 0M158 111l12-16" />
    <circle cx="158" cy="111" r="2.5" fill="currentColor" />
    {Array.from({ length: 27 }, (_, i) => <path d={`M${14 + i * 6.5} 168v16`} key={i} />)}
    <path d="M144 26h11m4 0h21" />
  </>;
}

function Plan({ hatch }: { hatch: string }) {
  return <>
    <text x="13" y="25">REDUCTION PLAN</text>
    <path d="M12 35h176M12 158h176" />
    {[138, 105, 145, 80, 115].map((length, i) => <g key={length}>
      <rect x="13" y={48 + i * 21} width="174" height="10" />
      <rect x="13" y={48 + i * 21} width={length} height="10" fill="currentColor" stroke="none" opacity=".7" />
      <rect x={13 + length} y={48 + i * 21} width={174 - length} height="10" fill={`url(#${hatch})`} />
    </g>)}
    <text x="13" y="179">REDUCE ONLY</text>
    <path d="M132 176h13m5 0h8m4 0h24" />
  </>;
}

function Engine({ pins }: { pins: string }) {
  return <>
    <rect x="8" y="8" width="184" height="184" fill={`url(#${pins})`} />
    <path fill="#0c0c0b" d="M48 35h111l7 7v108l-12 12H46l-9-8V46Z" />
    <path d="M48 44h105l5 5v96l-9 9H50l-5-5V49Z" />
    {Array.from({ length: 10 }, (_, i) => <g key={i}>
      <path d={`M${51 + i * 10} 26v8m0 129v9M26 ${51 + i * 10}h10m131 0h8`} />
    </g>)}
    <path d="M85 81l14-25h9L94 81Zm17 0 5-9 7 13h-11Z" fill="currentColor" stroke="none" />
    <text textAnchor="middle" x="102" y="112" className="lp-chip-name">PHOENIX</text>
    <text textAnchor="middle" x="102" y="129">LITESVM</text>
  </>;
}

function Receipt() {
  return <>
    <path d="M11 10h178v179H11ZM11 48h178M11 134h178" />
    <text x="18" y="34">EXECUTION RECEIPT</text>
    {[65, 89, 113].map(y => <g key={y}><path d={`M19 ${y}l4 4 8-9m10 4h53m45 0h39`} /></g>)}
    {Array.from({ length: 58 }, (_, i) => <path key={i} strokeWidth={i % 3 === 0 ? 2.4 : 1}
      d={`M${18 + i * 2.85} 141v29`} />)}
    <path d="M18 180h34m5 0h33m48 0h40" />
  </>;
}

export function Plates({ active, single = false }: { active: number; single?: boolean }) {
  const id = useId();
  const hatch = id + "-hatch";
  const pins = id + "-pins";
  const interiors = [<Portfolio key="portfolio" />, <Plan key="plan" hatch={hatch} />, <Engine key="engine" pins={pins} />, <Receipt key="receipt" />];
  const stage = positions[active + 1];
  const step = steps[active];
  const center = single ? 292 : stage[active];
  return <svg className="lp-plates" viewBox={single ? "20 56 660 445" : "0 0 700 900"} role="img"
    aria-label={descriptions[active] ?? "An isometric stack of portfolio, plan, execution and receipt plates."}>
    <defs>
      <pattern id={hatch} patternUnits="userSpaceOnUse" width="5" height="5">
        <path d="m0 5 5-5" stroke="currentColor" strokeWidth=".8" />
      </pattern>
      <pattern id={pins} patternUnits="userSpaceOnUse" width="10" height="10">
        <circle cx="5" cy="5" r="1.3" fill="currentColor" />
      </pattern>
    </defs>
    {[3, 2, 1, 0].filter(index => !single || index === active).map(index =>
      <g key={index} className="lp-plate" style={{
        transform: `translateY(${single ? 292 : stage[index]}px)`,
        color: active === index ? "#b4aaa0" : active < 0 ? "#5d5954" : "#504d49",
      }}>
        <path d="M154 0 350 111 546 0v14L350 125 154 14Z" fill="#10100f" stroke="currentColor" />
        <path d="M350 111v14" stroke="currentColor" />
        <g transform="matrix(.98 -.555 .98 .555 154 0)" fill="none" stroke="currentColor" strokeWidth="1.1">
          <rect width="200" height="200" fill="#080807" />
          <g className="lp-plate-ink" opacity={active === index ? 1 : .68}>{interiors[index]}</g>
          {[6, 194].map(x => [6, 194].map(y => <circle key={x + "-" + y} cx={x} cy={y} r="1.3" />))}
        </g>
      </g>)}
    {step && <g key={step.label} className="lp-callouts" transform={`translate(0 ${center})`}>
      <path d={leads[active]} fill="none" stroke="#756e66" />
      {step.callouts.map((label, i) => <g key={label} transform={i === 0 ? "translate(83 -169)" : "translate(491 -142)"}>
        <circle r="3.6" fill={step.color} /><text x="11" y="4">
          {label.toUpperCase().split(" ").map((word, line) => <tspan key={word} x="11" dy={line ? 16 : 0}>{word}</tspan>)}
        </text>
      </g>)}
    </g>}
  </svg>;
}
