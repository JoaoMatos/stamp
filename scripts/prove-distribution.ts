/**
 * Maintenance: prove that the repository is complete on its own, as a Git
 * checkout would be.
 *
 * Copies exactly the files Git would ship (tracked, plus untracked files Git
 * does not ignore, so uncommitted work counts) into a new folder under
 * `~/.cache/stamp`, or STAMP_PROVE_DIR. In that copy it installs from the
 * lockfile, runs `pnpm check`, runs `describe`, creates one app per available
 * identity mode and compares each tree hash with `golden/hashes.json`, runs
 * `verify` on each, and confirms that no shipped or generated file contains
 * the path of this checkout or of the home folder. Needs network for the
 * install; no Docker.
 *
 * Usage: node scripts/prove-distribution.ts [--keep]
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GOLDEN_NAME } from "../src/golden.ts";

const keep = process.argv.slice(2).includes("--keep");
const source = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const home = realpathSync(homedir());

// Not the system temp folder, for the same reason as scripts/prove.ts.
const workspace = process.env["STAMP_PROVE_DIR"] ?? join(home, ".cache", "stamp");
mkdirSync(workspace, { recursive: true });
const root = realpathSync(mkdtempSync(join(workspace, "distribution-")));
const copy = join(root, "stamp");
const apps = join(root, "apps");
const verified: string[] = [];

function run(label: string, command: string, args: readonly string[], cwd: string): string {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    // Windows needs a shell to find pnpm.cmd.
    shell: process.platform === "win32" && command === "pnpm",
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (result.status !== 0) {
    // The end of the output is where the failure is.
    const lines = output.split("\n");
    console.error(lines.slice(-80).join("\n"));
    const failedTests = [...new Set(lines.filter((line) => line.startsWith("✖ ")))];
    if (failedTests.length > 0) console.error(`Failed tests:\n${failedTests.join("\n")}`);
    throw new Error(`${label} failed (exit ${result.status ?? result.signal ?? "unknown"})`);
  }
  console.log(`ok  ${label}`);
  return result.stdout ?? "";
}

function shippedFiles(): { files: string[]; deleted: string[] } {
  const listed = run(
    "list the files Git would ship",
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    source,
  )
    .split("\0")
    .filter((path) => path !== "");
  const files: string[] = [];
  const deleted: string[] = [];
  for (const path of [...new Set(listed)].sort()) {
    try {
      lstatSync(join(source, path));
      files.push(path);
    } catch {
      // Tracked, but deleted in the working tree: it will not be in the next commit.
      deleted.push(path);
    }
  }
  return { files, deleted };
}

function copyFiles(files: readonly string[]): void {
  for (const path of files) {
    const from = join(source, path);
    const to = join(copy, path);
    mkdirSync(dirname(to), { recursive: true });
    if (lstatSync(from).isSymbolicLink()) symlinkSync(readlinkSync(from), to);
    else copyFileSync(from, to);
  }
}

function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) out.push(path);
    }
  };
  walk(dir);
  return out;
}

/** Files under `dir` that contain one of `needles`. */
function filesContaining(dir: string, needles: readonly string[]): string[] {
  return listFiles(dir).filter((path) => {
    const content = readFileSync(path, "latin1");
    return needles.some((needle) => content.includes(needle));
  });
}

interface Described {
  readonly commands: ReadonlyArray<{ readonly name: string }>;
  readonly options: ReadonlyArray<{ readonly name: string; readonly available?: readonly string[]; readonly default?: string }>;
}

interface Created {
  readonly ok: boolean;
  readonly options: { readonly auth: string; readonly deploy: string; readonly locale: string };
  readonly treeHash: string;
  readonly files: number;
}

const failed: string[] = [];

/** Runs one check. A failure is recorded and the next independent check still runs. */
function attempt<T>(fn: () => T): T | undefined {
  try {
    return fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`FAIL ${message}`);
    failed.push(message);
    return undefined;
  }
}

try {
  console.log(`Source:  ${source}\nCopy:    ${copy}\n`);
  const { files, deleted } = shippedFiles();
  copyFiles(files);
  verified.push(`${files.length} files copied, exactly those Git would ship`);
  if (deleted.length > 0) {
    verified.push(`${deleted.length} tracked files are deleted in the working tree and were left out: ${deleted.join(", ")}`);
  }

  // Before anything is installed or generated: the shipped files themselves.
  const needles = [...new Set([source, home, source.replaceAll("\\", "/"), home.replaceAll("\\", "/")])];
  attempt(() => {
    const leaking = filesContaining(copy, needles);
    if (leaking.length > 0) {
      throw new Error(`Shipped files contain a path of this machine:\n  ${leaking.map((path) => path.slice(copy.length + 1)).join("\n  ")}`);
    }
    verified.push("no shipped file contains the path of the checkout or of the home folder");
  });

  const installed = attempt(() => run("pnpm install --frozen-lockfile", "pnpm", ["install", "--frozen-lockfile"], copy));
  if (installed !== undefined) {
    verified.push("pnpm install --frozen-lockfile passes in the copy");
    attempt(() => {
      run("pnpm check (type check and generator tests)", "pnpm", ["check"], copy);
      verified.push("pnpm check passes in the copy");
    });
  }

  const cli = join(copy, "src", "cli.ts");
  const described = attempt((): Described => {
    const output: Described = JSON.parse(run("describe --json", process.execPath, [cli, "describe", "--json"], copy));
    verified.push(`describe --json lists the commands ${output.commands.map((command) => command.name).join(", ")}`);
    return output;
  });
  const auth = described?.options.find((option) => option.name === "--auth")?.available ?? [];
  if (described !== undefined && auth.length === 0) failed.push("describe lists no available --auth value");

  const golden: Record<string, string> = JSON.parse(readFileSync(join(copy, "golden", "hashes.json"), "utf8"));
  mkdirSync(apps);
  for (const mode of auth) {
    // The reference hashes are for apps named GOLDEN_NAME, and the name is in
    // some files, so each mode gets its own folder with an app of that name.
    const name = GOLDEN_NAME;
    const folder = join(apps, mode);
    mkdirSync(folder);
    attempt(() => {
      const created: Created = JSON.parse(
        run(`create ${name} --auth ${mode}`, process.execPath, [cli, "create", name, "--auth", mode, "--json"], folder),
      );
      const key = `auth=${created.options.auth} deploy=${created.options.deploy} locale=${created.options.locale}`;
      if (golden[key] === undefined) throw new Error(`golden/hashes.json has no entry for ${key}`);
      if (golden[key] !== created.treeHash) {
        throw new Error(`${key}: tree hash ${created.treeHash} differs from golden/hashes.json ${golden[key]}`);
      }
      verified.push(`${key}: ${created.files} files, tree hash matches golden/hashes.json`);
    });
    attempt(() => {
      run(`verify ${mode}/${name}`, process.execPath, [cli, "verify", name, "--json"], folder);
      verified.push(`verify ${mode}/${name} finds no difference`);
    });
  }

  attempt(() => {
    const leakingApps = filesContaining(apps, [...needles, copy, root]);
    if (leakingApps.length > 0) {
      throw new Error(`Generated files contain a path of this machine:\n  ${leakingApps.join("\n  ")}`);
    }
    verified.push("no generated file contains the path of the checkout, of the copy or of the home folder");
  });
} catch (error) {
  failed.push(error instanceof Error ? error.message : String(error));
} finally {
  if (keep) console.log(`\nKept ${root}`);
  else rmSync(root, { recursive: true, force: true });
}

console.log("\nVerified");
for (const line of verified) console.log(`  - ${line}`);
if (failed.length > 0) {
  console.error("\nFailed");
  for (const line of failed) console.error(`  - ${line.split("\n")[0]}`);
  process.exitCode = 1;
}
