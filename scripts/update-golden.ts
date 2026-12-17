/**
 * Maintenance: rewrite the reference outputs in `golden/`. Run it after an
 * intended change to the templates, then review the diff like any other
 * code: it is exactly what every new app will receive.
 *
 * Usage: pnpm update:golden
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toJson } from "../src/files.ts";
import { goldenCombinations, goldenKey, goldenOptions } from "../src/golden.ts";
import { AVAILABLE } from "../src/options.ts";
import { generateApp } from "../src/record.ts";

const root = fileURLToPath(new URL("../golden/", import.meta.url));

const hashes: Record<string, string> = {};
for (const combination of goldenCombinations()) {
  hashes[goldenKey(combination)] = generateApp(goldenOptions(combination)).record.treeHash;
}
writeFileSync(join(root, "hashes.json"), toJson(hashes));

rmSync(join(root, "apps"), { recursive: true, force: true });
for (const auth of AVAILABLE.auth) {
  const app = generateApp(goldenOptions({ auth, deploy: "none", locale: "pt-PT" }));
  for (const [path, content] of app.files) {
    const target = join(root, "apps", auth, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
console.log(`Wrote ${Object.keys(hashes).length} hashes and ${AVAILABLE.auth.length} full apps to ${root}`);
