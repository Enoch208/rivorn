import sweep from "../../../benchmarks/policy-sweep.json";
import receipt from "../../../receipts/demo-receipt.json";
import { CheckIt } from "@/components/landing/CheckIt";
import { Compare } from "@/components/landing/Compare";
import { Evidence } from "@/components/landing/Evidence";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Inside } from "@/components/landing/Inside";
import { InspectAccount } from "@/components/landing/InspectAccount";
import { MarketGrid } from "@/components/landing/MarketGrid";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { StartHere } from "@/components/landing/StartHere";
import { summarizeSweep } from "@/lib/landing-sweep";
import { recordedResult } from "@/lib/recorded";

export default function Page() {
  const result = recordedResult(receipt);
  const summary = summarizeSweep(sweep, receipt.inputs);
  return <div className="landing">
    <a className="lp-skip lp-pill lp-primary" href="#content">Skip to content</a>
    <SiteHeader />
    <main id="content" tabIndex={-1}>
      <Hero /><MarketGrid /><HowItWorks /><Compare result={result} largestCut={summary.recordedLargestCutAtoms} /><Inside />
      <Evidence result={result} sweep={summary} /><CheckIt /><StartHere /><InspectAccount />
    </main>
    <SiteFooter />
  </div>;
}
