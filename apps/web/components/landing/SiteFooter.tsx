import { Brand, liveHref } from "./Links";

export function SiteFooter() {
  return <footer className="lp-footer lp-border">
    <div className="lp-shell lp-inset">
      <div className="lp-footer-about"><Brand />
        <p>Scenarios are deterministic sensitivity analyses, not forecasts.</p>
        <p>Mainnet is read-only. Orders run in LiteSVM or as unsigned simulations.</p>
      </div>
      <nav aria-label="Product"><h2 className="lp-mono">Product</h2>
        <a href={liveHref}>Live account</a><a href="/lab">Recovery lab</a><a href="#inspect">Inspect an account</a>
      </nav>
      <nav aria-label="Data sources"><h2 className="lp-mono">Data</h2>
        <a href="/api/markets">Phoenix perpetuals API</a><a href="https://solana.com/docs/rpc">Solana mainnet RPC</a>
        <a href="https://www.npmjs.com/package/@ellipsis-labs/rise/v/0.14.1">Rise SDK 0.14.1</a>
      </nav>
    </div>
  </footer>;
}
