"use client";

import { useId, type ReactNode } from "react";
import { ArrowUpRight, FlaskConical, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ExposureDiagram } from "./ExposureDiagram";

export interface EntryHeroProps {
  readonly authority: string;
  readonly onAuthorityChange?: (authority: string) => void;
  readonly authorityError?: string;
  readonly onTryLab?: () => void;
  readonly onInspect?: (authority: string) => void;
  readonly onTryLive: () => void;
  readonly labDisabledReason?: string;
  readonly inspectDisabledReason?: string;
  readonly recorded?: ReactNode;
  readonly marketStrip?: ReactNode;
}

export function EntryHero(props: EntryHeroProps) {
  const id = useId();
  const labReason = props.labDisabledReason || (!props.onTryLab ? "The recovery lab is not connected." : undefined);
  const inspectReason = props.inspectDisabledReason || (!props.onInspect ? "Account lookup is not connected." : undefined)
    || (props.authorityError ? "Correct the account authority to continue." : undefined)
    || (!props.authority.trim() ? "Enter a Phoenix account authority." : undefined);
  return (
    <div className="entry">
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-kicker eyebrow"><span />Phoenix perpetuals <b>/</b> Solana</p>
          <h1>Which exposure to cut,<br /><em>and how little?</em></h1>
          <p className="hero-sub">Search for a reduce-only plan that meets your stress buffer. Compare it with a pro-rata trim under the same price shocks.</p>
        </div>
        <ExposureDiagram />
      </section>
      {props.recorded}
      <div className="entry-paths">
        <section className="entry-card lab-card">
          <div className="entry-card-heading"><FlaskConical size={19} aria-hidden="true" /><h2>Recovery lab</h2></div>
          <p>Set price shocks and position locks on a fixture portfolio.</p>
          <Button testId="try-lab" onClick={props.onTryLab} disabledReason={labReason}>Try recovery lab <ArrowUpRight size={15} aria-hidden="true" /></Button>
        </section>
        <section className="entry-card">
          <div className="entry-card-heading"><ScanLine size={19} aria-hidden="true" /><h2>Phoenix account</h2></div>
          <form className="inspection" onSubmit={event => {
            event.preventDefault();
            if (!inspectReason) props.onInspect?.(props.authority.trim());
          }}>
            <div className="field">
              <label htmlFor={id}>Account authority</label>
              <input data-testid="inspect-authority" className="text-input mono" id={id} value={props.authority} readOnly={!props.onAuthorityChange}
                onChange={event => props.onAuthorityChange?.(event.target.value)} autoCapitalize="none" spellCheck={false}
                placeholder="Solana public key" aria-invalid={Boolean(props.authorityError)}
                aria-describedby={props.authorityError ? id + "-error" : undefined} />
              {props.authorityError && <p id={id + "-error"} className="error" role="alert">{props.authorityError}</p>}
            </div>
            <Button testId="inspect-submit" type="submit" variant="secondary" disabledReason={inspectReason}>Inspect Phoenix account</Button>
          </form>
          <div className="mt-3">
            <Button testId="try-live" variant="secondary" onClick={props.onTryLive}>
              Try a live mainnet account <ArrowUpRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </section>
      </div>
      {props.marketStrip}
    </div>
  );
}
