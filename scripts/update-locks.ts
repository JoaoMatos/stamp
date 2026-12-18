/**
 * Maintenance: resolve dependencies and store the lockfile for each
 * dependency set. This is the only place Stamp uses the network; generation
 * only copies the stored result.
 *
 * Usage: pnpm update:locks
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { generate } from "../src/generate.ts";
import { LOCK_SETS, resolveVariant } from "../src/manifest.ts";
import { AVAILABLE, normalizeOptions } from "../src/options.ts";
import { lockPath } from "../src/templates.ts";

const LOCK_FILE = "pnpm-lock.yaml";
const WORKSPACE_FILE = "pnpm-workspace.yaml";

for (const lockSet of LOCK_SETS) {
  // Any mode with this dependency set gives the same lockfile.
  const auth = AVAILABLE.auth.find(
    (mode) => resolveVariant(normalizeOptions({ name: "lock-resolution", auth: mode })).lockSet === lockSet,
  );
  if (auth === undefined) continue;
  const options = normalizeOptions({ name: "lock-resolution", auth });
  const files = generate(options, { allowMissingLock: true });
  files.delete(LOCK_FILE);

  const dir = mkdtempSync(join(tmpdir(), "stamp-lock-"));
  try {
    for (const [path, content] of files) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    const result = spawnSync("pnpm", ["install", "--lockfile-only"], { cwd: dir, stdio: "inherit" });
    if (result.status !== 0) throw new Error(`pnpm could not resolve the "${lockSet}" dependency set`);

    // pnpm edits the workspace file when it relaxes a policy, for example for
    // a package published too recently. Fail rather than hide that.
    if (readFileSync(join(dir, WORKSPACE_FILE), "utf8") !== files.get(WORKSPACE_FILE)) {
      throw new Error(`pnpm changed ${WORKSPACE_FILE} while resolving. Review the versions in src/manifest.ts.`);
    }

    const target = lockPath(lockSet);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(join(dir, LOCK_FILE), "utf8"));
    console.log(`Stored ${target}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
