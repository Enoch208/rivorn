"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { SourceLabel } from "@/components/ui/SourceLabel";
import { API_ROUTES, MarketsResponseSchema, type MarketRow, type MarketsResponse } from "@/lib/contracts";
import { errorMessage, request } from "@/lib/client/http";
import { displayedPrice, timestamp } from "@/lib/client/format";

const columns: readonly Column<MarketRow>[] = [
  { key: "symbol", label: "Market", render: row => row.symbol },
  { key: "mark", label: "Mark", numeric: true, render: row => displayedPrice(row.markPriceUsd) },
  { key: "bid", label: "Best bid", numeric: true, render: row => displayedPrice(row.bestBidUsd) },
  { key: "ask", label: "Best ask", numeric: true, render: row => displayedPrice(row.bestAskUsd) },
  { key: "stats", label: "Stats timestamp", mono: true, render: row => timestamp(row.statsTimestampMs) },
  { key: "slot", label: "Book slot", numeric: true, mono: true, render: row => row.bookSlot ?? "Unavailable" },
];

export function LiveMarketStrip() {
  const [data, setData] = useState<MarketsResponse>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const result = await request(API_ROUTES.markets, MarketsResponseSchema, undefined, controller.signal);
        if (!controller.signal.aborted) {
          setData(result);
          setError("");
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setData(undefined);
          setError(errorMessage(cause));
        }
      } finally {
        pending = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, []);
  return <section className="market-strip">
    <header><h2><Activity size={17} aria-hidden="true" />Live market snapshot</h2>
      {data && <SourceLabel source={data.sourceLabel} tone="live" timestamp={"Observed " + timestamp(data.observedAtMs)} />}
    </header>
    {error && <p className="error" role="alert">{error}</p>}
    {!data && !error && <p className="empty" role="status">Reading Phoenix mainnet markets…</p>}
    {data && <DataTable caption="Phoenix mainnet market snapshot" rows={data.rows} columns={columns} rowKey={row => row.symbol} emptyText="No markets in this snapshot." />}
  </section>;
}
