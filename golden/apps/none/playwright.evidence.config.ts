import { defineConfig, devices } from "@playwright/test";
import { EVIDENCE_BASE_URL, EVIDENCE_PORT, testDatabaseUrl } from "./e2e/support/env";

/**
 * `pnpm evidence` (scripts/evidence.ts) runs this: the main flow of the app,
 * once, in a real browser, against a production build and the test
 * database. `e2e/evidence/flow.ts` saves the screenshots and the trace.
 */
export default defineConfig({
  testDir: "e2e/evidence",
  testMatch: "flow.ts",
  globalSetup: "./e2e/support/global-setup.ts",
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results/evidence",
  use: {
    baseURL: EVIDENCE_BASE_URL,
    locale: "en-US",
    // The flow records its own trace, with a fixed name, into `evidence/`.
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
  // The same kind of server as `pnpm test:e2e`, on a port of its own. It stops when the flow ends.
  webServer: {
    command: "pnpm build && pnpm start",
    url: `${EVIDENCE_BASE_URL}/api/health`,
    env: { PORT: String(EVIDENCE_PORT), DATABASE_URL: testDatabaseUrl() },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
