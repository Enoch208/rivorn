import type { PlanRequestBody, PlanResponse, WorkspaceResponse } from "../contracts";

export interface Planned {
  readonly inputs: PlanRequestBody;
  readonly response: PlanResponse;
}

export function approvalBlock(workspace: WorkspaceResponse, prepared: Planned) {
  const { plan, orders, ordersNote } = prepared.response;
  if (plan.status !== "FEASIBLE" || !plan.actions.length) return "A feasible plan with reduce-only actions is required.";
  if (workspace.mode === "LIVE_READ_ONLY") {
    const { snapshot } = prepared.inputs;
    if (snapshot.environment !== workspace.mode || plan.environment !== workspace.mode ||
      snapshot.snapshotHash !== workspace.snapshot.snapshotHash || plan.snapshotHash !== snapshot.snapshotHash) {
      return "The reviewed plan must use this live account snapshot.";
    }
    return;
  }
  if (!workspace.executable) return workspace.executionNote || "Execution is unavailable in this workspace.";
  if (!orders.length) return ordersNote || "No compiled orders available.";
  if (orders.length !== plan.actions.length || orders.some((order, index) => {
    const action = plan.actions[index];
    return !action || order.index !== index || order.symbol !== action.symbol || order.side !== action.side;
  })) return "Compiled orders do not match the plan actions.";
  if (orders.some(order => !order.inspectionPassed || !order.inspection.length || order.inspection.some(check => !check.passed))) {
    return "Every compiled order must pass inspection.";
  }
}
