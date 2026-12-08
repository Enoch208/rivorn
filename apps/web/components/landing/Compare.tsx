"use client";

import { useState } from "react";
import { ChartNoAxesCombined, ListChecks, SlidersHorizontal } from "lucide-react";
import { usd } from "@/lib/client/format";
import type { RecordedResult } from "@/lib/recorded";
import { RecordedCard } from "./RecordedCard";

const icons = [SlidersHorizontal, ChartNoAxesCombined, ListChecks];

export function Compare({ result, largestCut }: { result: RecordedResult; largestCut: string | null }) {
  const [open, setOpen] = useState<number | null>(0);
  const strategies = [
    { title: "Rivorn plan", body: "Search for the smallest cut in the grid while holding locked positions fixed. Keep the plan that clears the buffer in every selected scenario.",
      checks: ["Position locks respected", "Order-book costs included", usd(result.rivornCutAtoms) + " cut at the recorded marks"] },
    { title: "Pro-rata trim", body: "Apply one trim percentage to every position the policy lets you reduce. Stop at the first trim that meets the same stress buffer.",
      checks: ["Equal percentage across positions", "Same price shocks and fees", usd(result.proRataCutAtoms) + " cut at the recorded marks"] },
    { title: "Close largest first", body: "Rank the positions you can reduce by their absolute notional at mark. Close whole positions in that order until the policy is met or the permitted closes run out.",
      checks: ["Largest position first", "Whole-position reductions", largestCut === null ? "Same buffer and cost cap" : usd(largestCut) + " cut in the matching sweep row"] },
    { title: "Do nothing", body: "Hold the starting portfolio unchanged. Check the maintenance surplus and margin tier under each selected shock.",
      checks: ["Original positions retained", "No orders or trading costs", "Before-state surplus in each scenario"] },
  ];
  return <section className="lp-border" id="compare"><div className="lp-split lp-shell">
    <div className="lp-section-copy lp-compare-copy">
      <h2>Same constraint, four ways</h2>
      <div className="lp-accordion">
        {strategies.map(({ title, body, checks }, i) => <div className="lp-strategy" key={title} data-open={open === i}>
          <h3><button type="button" id={"strategy-" + i} aria-expanded={open === i} aria-controls={"strategy-body-" + i}
            onClick={() => setOpen(open === i ? null : i)}>{title}</button></h3>
          <div id={"strategy-body-" + i} hidden={open !== i} aria-labelledby={"strategy-" + i}>
            <p>{body}</p>
            <ul>{checks.map((check, index) => { const Icon = icons[index]; return <li key={check}><Icon size={17} aria-hidden="true" />{check}</li>; })}</ul>
            <a href="/lab" className="lp-pill lp-small-pill">Explore in lab</a>
          </div>
        </div>)}
      </div>
    </div>
    <RecordedCard result={result} />
  </div></section>;
}
