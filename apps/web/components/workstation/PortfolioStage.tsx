import { formatBps, toBig } from "@rivorn/shared";
import { Disclosure } from "@/components/ui/Disclosure";
import { Metric } from "@/components/ui/Metric";
import type { WorkspaceResponse } from "@/lib/contracts";
import { displayedPrice, riskTierLabel, timestamp, usd } from "@/lib/client/format";
import { BreakingPointPanel } from "./BreakingPointPanel";
import { CopyHash } from "./CopyHash";
import { ExposureDiagram } from "./ExposureDiagram";
import { PositionsTable, type PositionRow } from "./PositionsTable";

export function PortfolioStage({ workspace }: { readonly workspace: WorkspaceResponse }) {
  const { current, snapshot } = workspace;
  const { source } = snapshot;
  const live = workspace.mode === "LIVE_READ_ONLY";
  const positions = workspace.positions.map((row): PositionRow => {
    const pnl = toBig(row.unrealizedPnlAtoms);
    return {
      symbol: row.symbol, side: row.side, size: row.sizeUnits, mark: displayedPrice(row.markPriceUsd),
      entry: displayedPrice(row.entryPriceUsd), notional: usd(row.notionalAtoms), unrealizedPnl: usd(row.unrealizedPnlAtoms, true),
      pnlSign: pnl === 0n ? "zero" : pnl > 0n ? "positive" : "negative", shareOfGross: formatBps(row.shareOfGrossBps),
    };
  });
  return <>
    {live && workspace.scenarios[0] && <BreakingPointPanel scenario={workspace.scenarios[0]} />}
    <section className="portfolio-sheet" aria-label="Current margin">
      <div className="exposure-overview" data-illustrated={!live && positions.length > 0}>
        <div className="headline-metrics">
          <Metric label="Gross notional" value={usd(current.grossNotionalAtoms)} />
          <Metric label="Maintenance surplus" value={usd(current.maintenanceSurplusAtoms, true)}
            tone={toBig(current.maintenanceSurplusAtoms) < 0n ? "breach" : "neutral"} />
          <dl className="risk-tier"><dt>Risk tier</dt><dd>{riskTierLabel(current.riskTier)}</dd></dl>
        </div>
        {!live && <ExposureDiagram positions={workspace.positions} />}
      </div>
      <div className="margin-grid">
        <Metric label="Collateral" value={usd(current.collateralAtoms)} />
        <Metric label="Effective collateral" value={usd(current.effectiveCollateralAtoms)} />
        <Metric label="Maintenance margin" value={usd(current.maintenanceMarginAtoms)} />
      </div>
    </section>
    <PositionsTable positions={positions} source={{
      source: source.label, slot: source.slot?.toString(), timestamp: "Observed " + timestamp(source.observedAtMs),
      tone: live ? "live" : snapshot.environment === "FIXTURE_REPLAY" ? "fixture" : "local-vm",
    }} />
    <Disclosure summary="Snapshot source"><p className="helper source-detail">{source.detail}</p>
      <p className="helper mono">Market data {timestamp(source.marketDataTimestampMs)}</p>
    </Disclosure>
    {workspace.programs.length > 0 && <Disclosure summary="Pinned Phoenix program binaries">
      <dl className="hashes code-card">{workspace.programs.map(program => <div key={program.programId}>
        <dt>{program.file} · SHA-256</dt><dd><code>{program.sha256}</code><CopyHash label={program.file} value={program.sha256} /></dd>
      </div>)}</dl>
    </Disclosure>}
  </>;
}
