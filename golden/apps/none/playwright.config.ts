import { defineConfig, devices } from "@playwright/test";
import { E2E_BASE_URL, E2E_PORT, testDatabaseUrl } from "./e2e/support/env";

const isCi = Boolean(process.env["CI"]);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/support/global-setup.ts",
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  // In CI, also an HTML report with the trace of each failure, for the workflow to upload.
  reporter: isCi ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: E2E_BASE_URL,
    locale: "en-US",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Only the tests tagged @mobile run again on a phone-sized screen.
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  // The tests run against a production build and their own database, so they
  // never read or change the data you see in `pnpm dev`.
  webServer: {
    command: "pnpm build && pnpm start",
    url: `${E2E_BASE_URL}/api/health`,
    env: { PORT: String(E2E_PORT), DATABASE_URL: testDatabaseUrl() },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
