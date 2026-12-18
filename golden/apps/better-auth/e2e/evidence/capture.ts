import { join } from "node:path";
import { test as base } from "@playwright/test";

/** Where `pnpm evidence` writes. Git ignores it, and each run empties it first. */
export const EVIDENCE_DIR = join(process.cwd(), "evidence");

/** Save a screenshot of the page as the next numbered step: `01-<name>.png`, `02-<name>.png`, ... */
export type Capture = (name: string) => Promise<void>;

/**
 * A test with a `capture` step and a trace of the whole flow in
 * `evidence/trace.zip`, saved whether the flow passes or fails.
 */
export const test = base.extend<{ capture: Capture }>({
  capture: async ({ page }, provide) => {
    const context = page.context();
    await context.tracing.start({ title: "pnpm evidence", screenshots: true, snapshots: true });
    let step = 0;
    try {
      await provide(async (name) => {
        step += 1;
        const file = `${String(step).padStart(2, "0")}-${name}.png`;
        // No hover highlight from the last click in the picture.
        await page.mouse.move(0, 0);
        await page.screenshot({ path: join(EVIDENCE_DIR, file), fullPage: true, animations: "disabled" });
      });
    } finally {
      await context.tracing.stop({ path: join(EVIDENCE_DIR, "trace.zip") });
    }
  },
});

export { expect } from "@playwright/test";
