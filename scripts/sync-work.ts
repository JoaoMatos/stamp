/**
 * Maintenance: write the current templates over a working copy in `.work/`,
 * keeping its node_modules and local files. Used while editing templates.
 *
 * Usage: node scripts/sync-work.ts [auth]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate } from "../src/generate.ts";
import { normalizeOptions } from "../src/options.ts";

const auth = process.argv[2] ?? "anonymous";
const target = fileURLToPath(new URL(`../.work/${auth}/`, import.meta.url));
const files = generate(normalizeOptions({ name: `work-${auth}`, auth }), { allowMissingLock: true });

for (const [path, content] of files) {
  mkdirSync(dirname(join(target, path)), { recursive: true });
  writeFileSync(join(target, path), content);
}
console.log(`Wrote ${files.size} files to ${target}`);
