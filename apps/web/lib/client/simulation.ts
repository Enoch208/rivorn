import type { Snapshot } from "@rivorn/phoenix-adapter";
import type { Reduction } from "@rivorn/risk-core";
import type { SimulationResponse } from "../simulation-contract";
import { marketFormat } from "./format";

type Order = SimulationResponse["orders"][number];
type OrderBounds = Pick<Reduction, "symbol" | "side" | "baseLots" | "priceLimitTicks">;

export function matchesApprovedOrders(
  evidence: SimulationResponse, account: Pick<Snapshot["account"], "authority" | "traderAccount">, actions: readonly OrderBounds[],
) {
  return evidence.authority === account.authority && evidence.traderAccount === account.traderAccount &&
    evidence.orders.length === actions.length && actions.every((action, i) => {
      const order = evidence.orders[i];
      return order && order.symbol === action.symbol && order.side === action.side &&
        order.baseLots === action.baseLots && order.priceLimitTicks === action.priceLimitTicks;
    });
}

export function orderEvidence(snapshot: Snapshot, before: SimulationResponse["snapshotPositions"], order: Order) {
  const { symbol } = order;
  const market = marketFormat(snapshot, symbol);
  const position = (lots?: string) => lots === undefined ? "Unavailable" : `${market.units(lots)} ${symbol}`;
  const after = order.postState;
  return {
    size: position(order.baseLots),
    before: position(before[symbol]),
    after: after === null ? "No post-state" : after.source === "unavailable" ? `Unavailable · ${after.reason}` : position(after.positions[symbol]),
    rejection: order.status === "rejected" ? order.programErrorName ?? (typeof order.error === "string" ? order.error : JSON.stringify(order.error)) : null,
  };
}
