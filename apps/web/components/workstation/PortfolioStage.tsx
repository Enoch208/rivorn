import { formatBps, toBig } from "@rivorn/shared";
import { Disclosure } from "@/components/ui/Disclosure";
import { CopyHash } from "./CopyHash";
import { Metric } from "@/components/ui/Metric";
import { Panel } from "@/components/ui/Panel";
import type { WorkspaceResponse } from "@/lib/contracts";
import { displayedPrice, riskTierLabel, timestamp, usd } from "@/lib/client/format";
import { PositionsTable, type PositionRow } from "./PositionsTable";
import { BreakingPointPanel } from "./BreakingPointPanel";

export function PortfolioStage({ workspace }: { readonly workspace: WorkspaceResponse }) {
  const { current, snapshot } = workspace;
  const { source } = snapshot;
  const positions = workspace.positions.map((row): PositionRow => {
    const pnl = toBig(row.unrealizedPnlAtoms);
    return {
      symbol: row.symbol, side: row.side, size: row.sizeUnits, mark: displayedPrice(row.markPriceUsd),
      entry: displayedPrice(row.entryPriceUsd), notional: usd(row.notionalAtoms), unrealizedPnl: usd(row.unrealizedPnlAtoms, true),
      pnlSign: pnl === 0n ? "zero" : pnl > 0n ? "positive" : "negative", shareOfGross: formatBps(row.shareOfGrossBps),
    };
  });
  return <>
    {workspace.mode === "LIVE_READ_ONLY" && workspace.scenarios[0] && <BreakingPointPanel scenario={workspace.scenarios[0]} />}
    <Panel title="Current margin" eyebrow="Portfolio snapshot">
      <div className="margin-grid">
        <Metric label="Collateral" value={usd(current.collateralAtoms)} />
        <Metric label="Effective collateral" value={usd(current.effectiveCollateralAtoms)} />
        <Metric label="Maintenance margin" value={usd(current.maintenanceMarginAtoms)} />
        <Metric label="Maintenance surplus" value={usd(current.maintenanceSurplusAtoms, true)}
          tone={toBig(current.maintenanceSurplusAtoms) < 0n ? "breach" : "neutral"} />
        <Metric label="Risk tier" value={riskTierLabel(current.riskTier)} />
        <Metric label="Gross notional" value={usd(current.grossNotionalAtoms)} />
      </div>
    </Panel>
    <PositionsTable positions={positions} source={{
      source: source.label, slot: source.slot?.toString(), timestamp: "Observed " + timestamp(source.observedAtMs),
      tone: snapshot.environment === "LIVE_READ_ONLY" ? "live" : snapshot.environment === "FIXTURE_REPLAY" ? "fixture" : "local-vm",
    }} />
    <p className="helper">{source.detail} · Market data {timestamp(source.marketDataTimestampMs)}</p>
    {workspace.programs.length > 0 && <Disclosure summary="Pinned Phoenix program binaries">
      <dl className="hashes">{workspace.programs.map(program => <div key={program.programId}>
        <dt>{program.file} · SHA-256</dt><dd><code>{program.sha256}</code><CopyHash label={program.file} value={program.sha256} /></dd>
      </div>)}</dl>
    </Disclosure>}
  </>;
}
