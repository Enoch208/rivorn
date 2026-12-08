import { ArrowRight } from "lucide-react";
import { liveHref } from "./Links";

const routes = [
  { title: "Live account", href: liveHref, body: "Read a Phoenix account and find its breaking point." },
  { title: "Recovery lab", href: "/lab", body: "Run a fixture portfolio through planning, fills and replay." },
  { title: "Your own account", href: "#inspect", body: "Inspect a cross-margin portfolio with its public authority." },
  { title: "Markets", href: "#markets", body: "Read live mark prices and order-book slots for SOL, BTC and ETH." },
];

export function StartHere() {
  return <section className="lp-border"><div className="lp-section lp-shell lp-inset">
    <h2>Three minutes, start to finish</h2>
    <p className="lp-lead lp-start-lead">Follow the lab from the first stress test to a replayable receipt, or start with a live account.</p>
    <div className="lp-route-grid">{routes.map(route => <a href={route.href} key={route.title}>
      <h3>{route.title}<ArrowRight size={18} strokeWidth={1.4} aria-hidden="true" /></h3><p>{route.body}</p>
    </a>)}</div>
  </div></section>;
}
