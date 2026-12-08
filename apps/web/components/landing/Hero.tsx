import { ArrowRight } from "lucide-react";
import { GlyphBand } from "./GlyphBand";
import { LabLink, LiveLink } from "./Links";

export function Hero() {
  return <>
    <section className="lp-hero lp-shell lp-inset">
      <h1>Risk understood.<br />Exposure controlled.</h1>
      <p className="lp-lead">Set a stress buffer, shock prices and lock positions. Rivorn finds the smallest reduce-only plan that meets it on Phoenix perpetuals. <span>Same risk constraint, less exposure cut.</span></p>
      <div className="lp-actions"><LiveLink testId="try-live" /><LabLink testId="try-lab" /></div>
      <a className="lp-jump lp-mono" href="#compare"><i />Same constraint, less exposure cut <ArrowRight size={15} /></a>
    </section>
    <GlyphBand />
  </>;
}
