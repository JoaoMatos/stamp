/**
 * Maintenance: regenerate the Better Auth tables for the `better-auth`
 * mode and store them in the templates. Generation never runs Better Auth's
 * tool; it copies the stored result.
 *
 * Run it after changing the Better Auth version in `src/manifest.ts` or the
 * configuration in `templates/auth/better-auth/lib/auth/server.ts`, then run
 * `node scripts/update-migrations.ts better-auth <name>` if the tables changed.
 *
 * Usage: node scripts/update-auth-schema.ts
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate } from "../src/generate.ts";
import { resolveVariant } from "../src/manifest.ts";
import { normalizeOptions } from "../src/options.ts";

const OUTPUT = "db/auth-schema.ts";
const options = normalizeOptions({ name: "auth-schema-work", auth: "better-auth" });
const version = resolveVariant(options).dependencies["better-auth"];
if (version === undefined) throw new Error("The better-auth mode does not depend on better-auth");

const files = generate(options);
const dir = mkdtempSync(join(tmpdir(), "stamp-auth-schema-"));
const stored = fileURLToPath(new URL(`../templates/auth/better-auth/${OUTPUT}`, import.meta.url));

function run(command: string, args: readonly string[]): void {
  // The tool loads the app's configuration, which reads these two variables.
  const env = {
    ...process.env,
    BETTER_AUTH_SECRET: "only-for-schema-generation-not-a-real-secret",
    DATABASE_URL: "postgres://unused:unused@127.0.0.1:1/unused",
  };
  const result = spawnSync(command, args, { cwd: dir, stdio: "inherit", env });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
}

try {
  for (const [path, content] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    // The tool cannot load a file that imports `server-only`. This copy is thrown away.
    writeFileSync(join(dir, path), content.replace(/^import "server-only";\n/m, ""));
  }
  rmSync(join(dir, OUTPUT));
  run("pnpm", ["install", "--frozen-lockfile"]);
  // The tool's version follows the library's, so the tables match what the app runs.
  run("pnpm", ["dlx", `auth@${version}`, "generate", "--config", "lib/auth/server.ts", "--output", OUTPUT, "--yes"]);

  const content = readFileSync(join(dir, OUTPUT), "utf8").replaceAll("\r\n", "\n").trimEnd();
  writeFileSync(stored, `${content}\n`);
  console.log(`Stored ${stored}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
