"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { InspectRequestSchema } from "@/lib/contracts";
import { liveHref } from "./Links";

export function InspectAccount() {
  const router = useRouter();
  const [authority, setAuthority] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const result = InspectRequestSchema.safeParse({ authority: authority.trim() });
  const invalid = !result.success && (authority.length > 0 || submitted);
  return <section className="lp-final lp-shell lp-inset">
    <h2>Same risk constraint.<br />Less exposure cut.</h2>
    <form action="/inspect" id="inspect" onSubmit={event => {
      event.preventDefault();
      if (result.success) router.push("/inspect?authority=" + encodeURIComponent(result.data.authority));
      else setSubmitted(true);
    }}>
      <label htmlFor="lp-authority">Inspect any Phoenix account</label>
      <div className="lp-input-row">
        <input id="lp-authority" name="authority" data-testid="inspect-authority" value={authority} autoCapitalize="none"
          spellCheck={false} autoComplete="off" onChange={event => setAuthority(event.target.value)}
          placeholder="Public account authority" aria-invalid={invalid} aria-describedby={invalid ? "lp-error" : undefined} />
        <button type="submit" className="lp-pill lp-primary" data-testid="inspect-submit">Inspect account <ArrowRight size={15} /></button>
      </div>
      {invalid && <p className="error" id="lp-error" role="alert">Enter a base58 authority of 32 to 44 characters.</p>}
    </form>
    <a className="lp-text-link" href={liveHref}>Try the live example <ArrowRight size={14} /></a>
  </section>;
}
