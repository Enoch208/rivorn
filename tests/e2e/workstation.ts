import { expect, type Page } from "@playwright/test";

export const openLabStress = async (page: Page): Promise<void> => {
  await page.goto("/");
  await page.getByTestId("try-lab").click();
  await expect(page.getByTestId("workspace-ready")).toBeVisible();
  await page.getByRole("button", { name: "Set stress scenarios" }).click();
  await expect(page.getByTestId("generate-plan")).toBeEnabled();
};

export const setLock = async (page: Page, symbol: string, locked: boolean): Promise<void> => {
  const toggle = page.getByTestId("lock-" + symbol);
  if ((await toggle.getAttribute("aria-checked")) !== String(locked)) await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", String(locked));
};

export const generatePlan = async (page: Page): Promise<void> => {
  await page.getByTestId("generate-plan").click();
  await expect(page.getByTestId("plan-status")).toBeVisible();
};

export const recompute = async (page: Page): Promise<void> => {
  await page.getByTestId("recompute").click();
  await expect(page.getByTestId("recompute")).toBeEnabled();
};

export const approveAndExecute = async (page: Page, condition: "As planned" | "Top of book pulled (adverse move)"): Promise<void> => {
  await page.getByTestId("to-review").click();
  await page.getByText(condition, { exact: true }).click();
  await page.getByTestId("approve-confirm").check();
  await page.getByTestId("approve").click();
  await expect(page.getByTestId("execution-status")).toBeVisible();
};

export const verifyReceipt = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "View receipt" }).click();
  await expect(page.getByTestId("receipt-hash")).toHaveText(/^[0-9a-f]{64}$/);
  await page.getByTestId("verify-receipt").click();
  await expect(page.getByTestId("verify-result")).toContainText("Verification passed");
};
