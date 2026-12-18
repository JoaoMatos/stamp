/**
 * Maintenance: prove that a generated app works outside this repository.
 *
 * Generates an app in a new folder outside this repository (under
 * `~/.cache/stamp`, or STAMP_PROVE_DIR), installs it from the stored
 * lockfile, sets it up twice, runs its checks and browser tests, confirms
 * the schema matches the stored migrations, runs `pnpm evidence` and checks
 * its screenshots and trace, confirms in a throwaway Git repository that Git
 * sees exactly the generated files and none of what the steps produced, and
 * verifies that none of this changed a generated file. Needs network (first
 * run), Docker and the Playwright browser. Prints the time each step took.
 *
 * Usage: node scripts/prove.ts [auth] [--keep]
 */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { firstUse, waitFor } from "./lib/first-use.ts";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const auth = args.find((arg) => !arg.startsWith("--")) ?? "anonymous";
const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const name = "lista-demo";

// Not the system temp folder: on macOS, the Next.js 16.5.2 dev server fails
// about half of its cold starts for an app that lives there (every route
// answers 500, "Cannot find module '@swc/helpers/...'"). It was never seen
// anywhere else, and nobody keeps a project in the temp folder.
const workspace = process.env["STAMP_PROVE_DIR"] ?? join(homedir(), ".cache", "stamp");
mkdirSync(workspace, { recursive: true });
const root = realpathSync(mkdtempSync(join(workspace, "prove-")));
const app = join(root, name);
const timings: Array<[string, number]> = [];

/** What `pnpm evidence` must leave in `evidence/` for each identity mode: numbered screenshots and the trace. */
const EVIDENCE: Readonly<Record<string, readonly string[]>> = {
  none: ["01-catalogue.png", "02-switched-language.png", "trace.zip"],
  anonymous: ["01-empty-list.png", "02-item-added.png", "03-after-reload.png", "04-switched-language.png", "trace.zip"],
  "better-auth": [
    "01-sign-up.png",
    "02-signed-in.png",
    "03-item-added.png",
    "04-signed-out.png",
    "05-signed-in-again.png",
    "trace.zip",
  ],
};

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
  const devLog = join(root, "dev.log");
  const devOutput = openSync(devLog, "w");
  const dev = spawn("pnpm", ["dev"], { cwd: app, stdio: ["ignore", devOutput, devOutput], detached: true });
  try {
    const base = `http://localhost:${localEnv["PORT"]}`;
    await waitFor(`${base}/api/ready`, 60_000);
    const page = await fetch(`${base}/en`);
    if (page.status !== 200) throw new Error(`The page answered ${page.status}`);
    const label = await firstUse(auth, base);
    timings.push([`dev server up, page shown, ${label}`, (performance.now() - devStartedAt) / 1000]);
    console.log(`ok  ${label} ${((performance.now() - total) / 1000).toFixed(1)}s after starting`);
    timings.push([`TOTAL from create to ${label}`, (performance.now() - total) / 1000]);
  } catch (error) {
    console.error(`--- dev server output\n${readFileSync(devLog, "utf8")}---`);
    throw error;
  } finally {
    if (dev.pid !== undefined) process.kill(-dev.pid, "SIGTERM");
    closeSync(devOutput);
  }

  step("setup:local again", "pnpm", ["setup:local"], app);
  if (readFileSync(join(app, ".env.local"), "utf8") !== envAfterFirstSetup) {
    throw new Error("The second setup:local changed .env.local");
  }

  const check = step("check (lint, types, unit tests, build)", "pnpm", ["check"], app);
  const e2e = step("test:e2e (browser, real database)", "pnpm", ["test:e2e"], app);
  // Say how many tests ran, so a suite that ran nothing cannot pass for one that ran everything.
  console.log(`    unit: ${/Tests\s+(.*)/.exec(check)?.[1]?.trim() ?? "count not found"}`);
  console.log(`    e2e:  ${/(\d+ passed.*)/.exec(e2e)?.[1]?.trim() ?? "count not found"}`);

  step("evidence (browser, test database, screenshots and trace)", "pnpm", ["evidence"], app);
  const produced = readdirSync(join(app, "evidence")).sort();
  const expected = EVIDENCE[auth] ?? [];
  if (JSON.stringify(produced) !== JSON.stringify(expected)) {
    throw new Error(`evidence/ holds ${produced.join(", ")}; expected ${expected.join(", ")}`);
  }
  for (const file of produced) {
    if (statSync(join(app, "evidence", file)).size === 0) throw new Error(`evidence/${file} is empty`);
  }
  console.log(`    evidence: ${produced.join(", ")}`);

  // A Git repository in the throwaway app: Git must see exactly the generated
  // files, and nothing that install, setup, the tests or the evidence made.
  step("git init (throwaway repository in the proof folder)", "git", ["init", "--quiet"], app);
  const status = step("git status", "git", ["status", "--porcelain", "--untracked-files=all"], app);
  const seen = status
    .split("\n")
    .filter((line) => line.startsWith("?? "))
    .map((line) => line.slice(3))
    .sort();
  const record: { files: Record<string, string> } = JSON.parse(readFileSync(join(app, "stamp.json"), "utf8"));
  const generated = [...Object.keys(record.files), "stamp.json"].sort();
  const unexpected = seen.filter((path) => !generated.includes(path));
  const hidden = generated.filter((path) => !seen.includes(path));
  if (unexpected.length > 0 || hidden.length > 0) {
    throw new Error(`Git sees what it should ignore: ${unexpected.join(", ")}; Git ignores generated files: ${hidden.join(", ")}`);
  }
  const evidencePaths = produced.map((file) => `evidence/${file}`);
  const ignoredByGit = step("git check-ignore evidence/", "git", ["check-ignore", ...evidencePaths], app);
  if (ignoredByGit.trim().split("\n").sort().join(",") !== evidencePaths.join(",")) {
    throw new Error(`Git does not ignore every evidence file:\n${ignoredByGit}`);
  }
  console.log(`    git sees the ${seen.length} generated files and nothing else`);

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
