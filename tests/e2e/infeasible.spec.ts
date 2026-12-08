import { expect, test } from "@playwright/test";
import { generatePlan, openLabStress, setLock } from "./workstation";

test("locking SOL and BTC leaves no feasible plan and blocks review", async ({ page }) => {
  await openLabStress(page);
  await setLock(page, "SOL", true);
  await setLock(page, "BTC", true);
  await generatePlan(page);
  await expect(page.getByTestId("plan-status")).toContainText("NO_FEASIBLE_PLAN_FOUND");
  await expect(page.getByText("NO_FEASIBLE_PLAN_IN_SEARCHED_GRID")).toBeVisible();
  await expect(page.getByText("CLOSING_EVERY_UNLOCKED_POSITION_STILL_FAILS")).toBeVisible();
  await expect(page.getByTestId("comparison-headline")).toHaveCount(0);
  await expect(page.getByTestId("to-review")).toBeDisabled();
});
