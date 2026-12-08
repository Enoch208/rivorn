import type { Book, CandidateFill, Evaluator, Position, Scenario, ScenarioOutcome } from "@rivorn/risk-core";

export const TEACHING_MARK_TICKS = 1_000_000n;

export interface TeachingAccount {
  readonly collateralAtoms: bigint;
  readonly positions: readonly { symbol: string; signedLots: bigint }[];
  readonly maintenanceBps: bigint;
}

export const teachingPosition = (symbol: string, signedLots: bigint, feeMicro = 2_000): Position => ({
  symbol,
  signedBaseLots: signedLots.toString(),
  markPriceTicks: TEACHING_MARK_TICKS.toString(),
  tickSize: "1",
  baseLotDecimals: 0,
  takerFeeMicro: feeMicro,
});

export const deepBook = (symbol: string, depthLots = 1_000_000n): Book => ({
  symbol,
  bids: [{ priceTicks: TEACHING_MARK_TICKS.toString(), baseLots: depthLots.toString() }],
  asks: [{ priceTicks: TEACHING_MARK_TICKS.toString(), baseLots: depthLots.toString() }],
});

const shockFor = (scenario: Scenario, symbol: string): bigint => BigInt(scenario.shockBpsBySymbol[symbol] ?? 0);

export const teachingEvaluator = (account: TeachingAccount, scenarios: readonly Scenario[]): Evaluator =>
  (fills: readonly CandidateFill[]): ScenarioOutcome[] => {
    const fees = fills.reduce((total, fill) => total + fill.feeAtoms, 0n);
    const remaining = account.positions.map((position) => {
      const fill = fills.find((item) => item.symbol === position.symbol);
      const reduced = fill ? (position.signedLots > 0n ? -fill.baseLots : fill.baseLots) : 0n;
      return { symbol: position.symbol, lots: position.signedLots + reduced };
    });
    return scenarios.map((scenario) => {
      let pnl = 0n;
      let maintenance = 0n;
      for (const position of remaining) {
        const shock = shockFor(scenario, position.symbol);
        const notional = position.lots * TEACHING_MARK_TICKS;
        pnl += (notional * shock) / 10_000n;
        const stressed = (notional * (10_000n + shock)) / 10_000n;
        maintenance += ((stressed < 0n ? -stressed : stressed) * account.maintenanceBps) / 10_000n;
      }
      const effective = account.collateralAtoms - fees + pnl;
      return {
        scenarioId: scenario.id,
        effectiveCollateralAtoms: effective,
        maintenanceMarginAtoms: maintenance,
        riskTier: effective >= maintenance ? "safe" : "liquidatable",
      };
    });
  };

export const usd = (dollars: number): bigint => BigInt(Math.round(dollars * 100)) * 10_000n;
