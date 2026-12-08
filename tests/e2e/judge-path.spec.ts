import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { approveAndExecute, generatePlan, openLabStress, recompute, setLock, verifyReceipt } from "./workstation";

const HEADLINE = "Same constraint, $16,830.70 less exposure cut than pro-rata (38.86% less)";

test("the entry page shows the committed receipt's comparison, matching the live plan", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("recorded-result")).toContainText(HEADLINE);
  await expect(page.getByTestId("recorded-result")).toContainText("COMPLETED · 2 of 2 orders filled");
});

test("lab plan beats pro-rata, survives a lock, executes on Phoenix binaries and replays", async ({ page }) => {
  await openLabStress(page);
  await generatePlan(page);
  await expect(page.getByTestId("plan-status")).toContainText("FEASIBLE");
  await expect(page.getByTestId("comparison-headline")).toHaveText(HEADLINE);

  await setLock(page, "SOL", true);
  await recompute(page);
  await expect(page.getByTestId("plan-status")).toContainText("FEASIBLE");
  await expect(page.getByText("Pro-rata found no feasible trim in 1% steps")).toBeVisible();

  await setLock(page, "SOL", false);
  await recompute(page);
  await expect(page.getByTestId("comparison-headline")).toHaveText(HEADLINE);

  await approveAndExecute(page, "As planned");
  await expect(page.getByTestId("execution-status")).toHaveText("COMPLETED");

  await verifyReceipt(page);
  const shown = await page.getByTestId("receipt-hash").textContent();
  const download = page.waitForEvent("download");
  await page.getByTestId("download-receipt").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^rivorn-receipt-rcpt_[0-9a-f]{16}\.json$/);
  const receipt = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(receipt.receiptHash).toBe(shown);
  expect(receipt.execution.status).toBe("COMPLETED");
});

test("an adverse move at send time ends partial with the program's own refusal", async ({ page }) => {
  await openLabStress(page);
  await generatePlan(page);
  await approveAndExecute(page, "Top of book pulled (adverse move)");
  await expect(page.getByTestId("execution-status")).toHaveText("PARTIAL");
  await expect(page.getByText("OrderIocMinimumNotMet").first()).toBeVisible();
  await verifyReceipt(page);
});
