import {
  type ParsedPhoenixEvent,
  type SentTransaction,
  decodeOrderFilledEvent,
  decodeSplineFilledEvent,
  decodeTradeSummaryEvent,
} from "@ellipsis-labs/rise/litesvm";
import { getBase58Decoder } from "@solana/kit";

export interface DecodedFill {
  readonly baseLots: bigint;
  readonly priceTicks: bigint;
  readonly quoteAtoms: bigint;
}

export interface DecodedExecution {
  readonly signature: string;
  readonly computeUnits: bigint;
  readonly fills: readonly DecodedFill[];
  readonly filledLots: bigint;
  readonly quoteAtoms: bigint;
  readonly takerFeeAtoms: bigint;
}

const fillOf = (event: ParsedPhoenixEvent): DecodedFill | null => {
  const decoded = event.eventType === "OrderFilled" ? decodeOrderFilledEvent(event) : event.eventType === "SplineFilled" ? decodeSplineFilledEvent(event) : null;
  return decoded ? { baseLots: decoded.baseLotsFilled, priceTicks: decoded.priceTicks, quoteAtoms: decoded.quoteLotsFilled } : null;
};

export const decodeExecution = (sent: SentTransaction): DecodedExecution => {
  const events = sent.events().instructions.flatMap((instruction) => instruction.events);
  const fills = events.map(fillOf).filter((fill): fill is DecodedFill => fill !== null);
  const summaries = events
    .filter((event) => event.eventType === "TradeSummary")
    .map((event) => decodeTradeSummaryEvent(event))
    .filter((summary) => summary !== null);
  const filledLots = fills.reduce((total, fill) => total + fill.baseLots, 0n);
  const summaryLots = summaries.reduce((total, summary) => total + summary.baseLotsFilled, 0n);
  if (summaries.length > 0 && summaryLots !== filledLots) {
    throw new Error(`fill events report ${filledLots} lots but trade summaries report ${summaryLots}`);
  }
  return {
    signature: getBase58Decoder().decode(sent.metadata.signature()),
    computeUnits: sent.metadata.computeUnitsConsumed(),
    fills,
    filledLots,
    quoteAtoms: fills.reduce((total, fill) => total + fill.quoteAtoms, 0n),
    takerFeeAtoms: summaries.reduce((total, summary) => total + summary.feeInQuoteLots, 0n),
  };
};

export const averagePriceTicks = (fills: readonly DecodedFill[]): bigint | null => {
  const lots = fills.reduce((total, fill) => total + fill.baseLots, 0n);
  if (lots === 0n) {
    return null;
  }
  return fills.reduce((total, fill) => total + fill.baseLots * fill.priceTicks, 0n) / lots;
};
