/**
 * `pnpm evidence`: show that the app works, without reading its code.
 *
 * Builds the app, starts it on its own port against the test database (never
 * the development one), walks the main flow in a real browser and saves a
 * numbered screenshot of each step and a trace in `evidence/`, which Git
 * ignores. The server stops when the flow ends, whether it passed or not.
 * Exits with a non-zero code when the flow fails.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { EVIDENCE_PORT, mainDatabaseUrl } from "../e2e/support/env.ts";
import { findFreePort } from "./lib/ports.ts";

const EVIDENCE_DIR = "evidence";
const PLAYWRIGHT = "node_modules/@playwright/test/cli.js";

function stop(message: string): never {
  console.error(`\nevidence stopped: ${message}`);
  process.exit(1);
}

try {
  mainDatabaseUrl();
} catch {
  stop("DATABASE_URL is not set. Run `pnpm setup:local` first.");
}

if ((await findFreePort(EVIDENCE_PORT)) !== EVIDENCE_PORT) {
  stop(
    `port ${EVIDENCE_PORT} is in use. \`pnpm evidence\` starts its own server there, separate from \`pnpm dev\` ` +
      "and `pnpm test:e2e`. Another `pnpm evidence` may still be running, or another program uses the port. " +
      `Stop it, or pick a free port: EVIDENCE_PORT=${EVIDENCE_PORT + 1} pnpm evidence`,
  );
}

// Only this run's files: no screenshot left over from an older flow.
rmSync(EVIDENCE_DIR, { recursive: true, force: true });
mkdirSync(EVIDENCE_DIR);

const child = spawn(process.execPath, [PLAYWRIGHT, "test", "--config", "playwright.evidence.config.ts"], {
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code, signal) => {
  const files = readdirSync(EVIDENCE_DIR).sort();
  if (code === 0) {
    console.log(`\nEvidence saved in ${EVIDENCE_DIR}/:`);
    for (const file of files) console.log(`  ${file}`);
    console.log(`\nOpen the trace with: pnpm exec playwright show-trace ${EVIDENCE_DIR}/trace.zip`);
    process.exit(0);
  }
  console.error(`\nThe flow did not complete (${signal ?? `exit ${code}`}). The output above says which step failed.`);
  if (files.includes("trace.zip")) {
    console.error(`The trace of the failed run: pnpm exec playwright show-trace ${EVIDENCE_DIR}/trace.zip`);
  }
  console.error("If the database is not running, start it with `pnpm setup:local`.");
  process.exit(code ?? 1);
});
