/**
 * Maintenance: after editing a `db/schema.ts` template, create the matching
 * migration and store it in the templates. Generation never runs
 * drizzle-kit, because its file names and journal carry the current time.
 *
 * Usage: node scripts/update-migrations.ts <auth> <migration-name>
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate } from "../src/generate.ts";
import { normalizeOptions } from "../src/options.ts";

const [auth, name] = process.argv.slice(2);
if (auth === undefined || name === undefined || !/^[a-z0-9_]+$/.test(name)) {
  console.error("Usage: node scripts/update-migrations.ts <auth> <migration_name>");
  process.exit(2);
}

const files = generate(normalizeOptions({ name: "migration-work", auth }));
const dir = mkdtempSync(join(tmpdir(), "stamp-migration-"));
const stored = fileURLToPath(new URL(`../templates/auth/${auth}/drizzle/`, import.meta.url));

function run(command: string, args: readonly string[]): void {
  const result = spawnSync(command, args, { cwd: dir, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
}

function copyNormalized(from: string, to: string): void {
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      copyNormalized(join(from, entry.name), join(to, entry.name));
      continue;
    }
    // Templates end with exactly one newline; drizzle-kit writes none.
    const content = readFileSync(join(from, entry.name), "utf8").replaceAll("\r\n", "\n").trimEnd();
    mkdirSync(to, { recursive: true });
    writeFileSync(join(to, entry.name), `${content}\n`);
  }
}

try {
  for (const [path, content] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  run("pnpm", ["install", "--frozen-lockfile"]);
  run("pnpm", ["exec", "drizzle-kit", "generate", "--name", name]);
  copyNormalized(join(dir, "drizzle"), stored);
  console.log(`Stored migrations in ${stored}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
