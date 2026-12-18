/**
 * Maintenance: install and check every combination of options this version
 * can generate (identity mode x deploy target x starting language).
 *
 * For each one, in a new folder outside this repository (under
 * `~/.cache/stamp`, or STAMP_PROVE_DIR): `stamp create`, then
 * `pnpm install --frozen-lockfile`, then the app's own `pnpm check` (lint,
 * types, unit tests, production build), then `stamp verify` to confirm that
 * none of it changed a generated file. Needs the network on the first run;
 * no Docker and no database. Prints one line per combination and a summary.
 *
 * Usage: node scripts/check-combinations.ts [auth...] [--keep]
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { goldenCombinations, goldenKey } from "../src/golden.ts";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const only = args.filter((arg) => !arg.startsWith("--"));
const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

const workspace = process.env["STAMP_PROVE_DIR"] ?? join(homedir(), ".cache", "stamp");
mkdirSync(workspace, { recursive: true });
const root = realpathSync(mkdtempSync(join(workspace, "combinations-")));

const combinations = goldenCombinations().filter((combination) => only.length === 0 || only.includes(combination.auth));
if (combinations.length === 0) {
  console.error(`No combination matches ${only.join(", ")}.`);
  process.exit(2);
}

interface Outcome {
  readonly key: string;
  readonly ok: boolean;
  readonly seconds: number;
  readonly detail: string;
}

const outcomes: Outcome[] = [];

function run(command: string, commandArgs: readonly string[], cwd: string): { ok: boolean; output: string } {
  const result = spawnSync(command, commandArgs, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, CI: "" },
  });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

try {
  for (const combination of combinations) {
    const key = goldenKey(combination);
    const name = `app-${combination.auth}-${combination.deploy}-${combination.locale.toLowerCase()}`;
    const app = join(root, name);
    const startedAt = performance.now();
    const steps: Array<[string, string, readonly string[], string]> = [
      [
        "create",
        process.execPath,
        [cli, "create", name, "--auth", combination.auth, "--deploy", combination.deploy, "--locale", combination.locale],
        root,
      ],
      ["install", "pnpm", ["install", "--frozen-lockfile"], app],
      ["check", "pnpm", ["check"], app],
      ["verify", process.execPath, [cli, "verify", name], root],
    ];
    let failure: string | undefined;
    let tests = "";
    for (const [label, command, commandArgs, cwd] of steps) {
      const result = run(command, commandArgs, cwd);
      if (!result.ok) {
        failure = `${label} failed\n${result.output}`;
        break;
      }
      if (label === "check") tests = /Tests\s+(.*)/.exec(result.output)?.[1]?.trim() ?? "test count not found";
    }
    const seconds = (performance.now() - startedAt) / 1000;
    outcomes.push({ key, ok: failure === undefined, seconds, detail: failure ?? tests });
    console.log(`${failure === undefined ? "ok  " : "FAIL"}  ${key}  (${seconds.toFixed(1)}s)  ${failure === undefined ? tests : ""}`);
    if (failure !== undefined) console.error(failure);
    if (!keep) rmSync(app, { recursive: true, force: true });
  }
} finally {
  if (keep) console.log(`\nKept ${root}`);
  else rmSync(root, { recursive: true, force: true });
}

const failed = outcomes.filter((outcome) => !outcome.ok);
const total = outcomes.reduce((sum, outcome) => sum + outcome.seconds, 0);
console.log(
  `\n${outcomes.length - failed.length} of ${outcomes.length} combinations passed install, check and verify ` +
    `in ${total.toFixed(0)}s.`,
);
if (failed.length > 0) {
  console.log(`Failed: ${failed.map((outcome) => outcome.key).join("; ")}`);
  process.exitCode = 1;
}
