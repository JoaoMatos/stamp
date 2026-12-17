/**
 * Maintenance: prove that a generated app works outside this repository.
 *
 * Generates an app in a temporary folder, installs it from the stored
 * lockfile, sets it up twice, runs its checks and browser tests, confirms
 * the schema matches the stored migrations, and verifies that none of this
 * changed a generated file. Needs network (first run), Docker and the
 * Playwright browser. Prints the time each step took.
 *
 * Usage: node scripts/prove.ts [auth] [--keep]
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const auth = args.find((arg) => !arg.startsWith("--")) ?? "anonymous";
const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const name = "lista-demo";

const root = realpathSync(mkdtempSync(join(tmpdir(), "stamp-prove-")));
const app = join(root, name);
const timings: Array<[string, number]> = [];

function step(label: string, command: string, commandArgs: readonly string[], cwd: string): string {
  const startedAt = performance.now();
  const result = spawnSync(command, commandArgs, { cwd, encoding: "utf8", env: { ...process.env, CI: "" } });
  const seconds = (performance.now() - startedAt) / 1000;
  timings.push([label, seconds]);
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (result.status !== 0) {
    console.error(output);
    throw new Error(`${label} failed (exit ${result.status})`);
  }
  console.log(`ok  ${label} (${seconds.toFixed(1)}s)`);
  return output;
}

async function waitFor(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${url} did not answer within ${timeoutMs / 1000}s`);
}

let localEnv: Record<string, string | undefined> = {};
try {
  const total = performance.now();
  step("create", process.execPath, [cli, "create", name, "--auth", auth, "--json"], root);
  step("install from the stored lockfile", "pnpm", ["install", "--frozen-lockfile"], app);
  step("setup:local", "pnpm", ["setup:local"], app);

  const envAfterFirstSetup = readFileSync(join(app, ".env.local"), "utf8");
  localEnv = parseEnv(envAfterFirstSetup);

  // Time from the first command until a person could use the app.
  const devStartedAt = performance.now();
  const dev = spawn("pnpm", ["dev"], { cwd: app, stdio: "ignore", detached: true });
  try {
    const base = `http://localhost:${localEnv["PORT"]}`;
    await waitFor(`${base}/api/ready`, 60_000);
    const page = await fetch(`${base}/en`);
    if (page.status !== 200) throw new Error(`The page answered ${page.status}`);
    const created = await fetch(`${base}/api/items`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ title: "First item" }),
    });
    if (created.status !== 201) throw new Error(`Creating an item answered ${created.status}`);
    timings.push(["dev server up, page shown, first item saved", (performance.now() - devStartedAt) / 1000]);
    console.log(`ok  first item saved ${((performance.now() - total) / 1000).toFixed(1)}s after starting`);
    timings.push(["TOTAL from create to first saved item", (performance.now() - total) / 1000]);
  } finally {
    if (dev.pid !== undefined) process.kill(-dev.pid, "SIGTERM");
  }

  step("setup:local again", "pnpm", ["setup:local"], app);
  if (readFileSync(join(app, ".env.local"), "utf8") !== envAfterFirstSetup) {
    throw new Error("The second setup:local changed .env.local");
  }

  step("check (lint, types, unit tests, build)", "pnpm", ["check"], app);
  step("test:e2e (browser, real database)", "pnpm", ["test:e2e"], app);

  const migrationsBefore = readdirSync(join(app, "drizzle")).length;
  step("schema matches stored migrations", "pnpm", ["exec", "drizzle-kit", "generate"], app);
  if (readdirSync(join(app, "drizzle")).length !== migrationsBefore) {
    throw new Error("db/schema.ts has changes that the stored migrations do not contain");
  }

  step("verify: no generated file changed", process.execPath, [cli, "verify", name], root);

  console.log("\nTimings");
  for (const [label, seconds] of timings) console.log(`  ${seconds.toFixed(1).padStart(6)}s  ${label}`);
} finally {
  if (keep) {
    console.log(`\nKept ${app}`);
  } else {
    const project = localEnv["COMPOSE_PROJECT_NAME"];
    if (project !== undefined) {
      spawnSync("docker", ["compose", "--project-name", project, "down", "--volumes"], { cwd: app, encoding: "utf8" });
    }
    rmSync(root, { recursive: true, force: true });
  }
}
