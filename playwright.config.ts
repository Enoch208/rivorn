import { defineConfig, devices } from "@playwright/test";

const externalUrl = process.env.RIVORN_E2E_URL;
const localUrl = "http://localhost:5230";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 45_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: externalUrl ?? localUrl,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: externalUrl ? undefined : {
    command: "pnpm --filter @rivorn/web dev",
    url: localUrl,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
