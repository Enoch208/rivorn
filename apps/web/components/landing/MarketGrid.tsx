"use client";

import { useEffect, useState } from "react";
import { API_ROUTES, MarketsResponseSchema, type MarketsResponse } from "@/lib/contracts";
import { displayedPrice, timestamp } from "@/lib/client/format";
import { errorMessage, request } from "@/lib/client/http";

const symbols = ["SOL", "BTC", "ETH"] as const;

export function MarketGrid() {
  const [snapshot, setSnapshot] = useState<MarketsResponse>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      try {
        const result = await request(API_ROUTES.markets, MarketsResponseSchema, undefined, controller.signal);
        if (controller.signal.aborted) return;
        setSnapshot(result);
        setError("");
      } catch (cause) {
        if (controller.signal.aborted) return;
        setSnapshot(undefined);
        setError(errorMessage(cause));
      }
      timer = window.setTimeout(refresh, 15_000);
    }
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);
  const missing = snapshot || error ? "Unavailable" : "Loading…";
  return <section className="lp-markets lp-border" id="markets" aria-labelledby="markets-title">
    <div className="lp-market-grid lp-shell">
      <h2 id="markets-title" className="lp-mono">Live Phoenix markets <span>· Read-only</span></h2>
      {symbols.map(symbol => {
        const row = snapshot?.rows.find(market => market.symbol === symbol);
        return <div key={symbol} className="lp-market-mark">
          <span className="lp-data-label">{symbol} mark</span><strong>{row ? displayedPrice(row.markPriceUsd) : missing}</strong>
        </div>;
      })}
      <div className="lp-market-time" title={error || snapshot?.sourceLabel}>
        <span className="lp-data-label">Snapshot · UTC</span>
        <strong>{snapshot ? timestamp(snapshot.observedAtMs).split(" ")[1] : missing}</strong>
        {error && <span className="sr-only">{error}</span>}
      </div>
      {symbols.map(symbol => <div key={symbol} className="lp-slot">
        <span className="lp-data-label">{symbol} book slot</span>
        <strong>{snapshot?.rows.find(market => market.symbol === symbol)?.bookSlot ?? missing}</strong>
      </div>)}
      {["Phoenix programs in LiteSVM", "Solana mainnet RPC", "Rise SDK 0.14.1"].map(fact =>
        <div className="lp-market-fact lp-mono" key={fact}>{fact}</div>)}
    </div>
  </section>;
}
