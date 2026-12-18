import assert from "node:assert/strict";
import { posix } from "node:path";
import { test } from "node:test";
import { goldenCombinations, goldenKey, goldenOptions } from "../src/golden.ts";
import { createIgnoreMatcher } from "../src/ignore.ts";
import { IGNORE_PATTERNS, KEEP_PATTERNS } from "../src/manifest.ts";
import { AVAILABLE, normalizeOptions } from "../src/options.ts";
import { generateApp } from "../src/record.ts";

// The documents an agent reads in a generated app must describe that app:
// every file they point at exists in it, every command they name is one it
// has, and nothing belongs to another identity mode.

const ignored = createIgnoreMatcher(IGNORE_PATTERNS, KEEP_PATTERNS);

const GUIDES = [
  "docs/replace-the-demo.md",
  "docs/add-a-route.md",
  "docs/add-a-migration.md",
  "docs/test-isolation.md",
  "docs/deploy/README.md",
];

function isDocument(path: string): boolean {
  return path === "AGENTS.md" || path === "README.md" || (path.startsWith("docs/") && path.endsWith(".md"));
}

function exists(files: ReadonlyMap<string, string>, path: string): boolean {
  const clean = path.replace(/\/+$/, "");
  if (files.has(clean)) return true;
  const prefix = `${clean}/`;
  return [...files.keys()].some((file) => file.startsWith(prefix));
}

/** The text outside fenced code blocks: inline code spans there are references, not commands. */
function prose(content: string): string {
  return content.replace(/^```[^\n]*\n[\s\S]*?^```$/gm, "");
}

/**
 * Inline code that names a file or folder of the app. The rule: a single
 * backticked token, with no space, that contains a `/`, and is not
 * - a URL route or an absolute path (starts with `/`), a URL (`://`), an
 *   import alias (`@/`) or a home path (`~`);
 * - a placeholder for a file to create (contains `<`, `>`, `{`, `}`, `*` or `$`);
 * - an import from a dependency (`next/server`: the first segment is a package the app declares);
 * - something the app makes at run time, which Git ignores (`node_modules/`,
 *   `evidence/`, `.next/` and the rest of IGNORE_PATTERNS).
 * Paths inside commands (code spans with spaces, fenced blocks) are not checked.
 */
function codePaths(content: string, packages: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const match of prose(content).matchAll(/`([^`\n]+)`/g)) {
    const token = match[1] ?? "";
    if (/\s/.test(token) || !token.includes("/")) continue;
    if (/^[/@~]/.test(token) || token.includes("://") || /[<>{}*$]/.test(token)) continue;
    if (packages.has(token.split("/")[0] ?? "")) continue;
    const clean = token.replace(/\/+$/, "");
    if (ignored(clean, token.endsWith("/"))) continue;
    out.push(token);
  }
  return out;
}

/** Targets of Markdown links that point inside the app, resolved from the document's folder. */
function linkTargets(path: string, content: string): Array<{ target: string; resolved: string }> {
  const out: Array<{ target: string; resolved: string }> = [];
  for (const match of prose(content).matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = match[1] ?? "";
    if (/^[a-z][a-z+.-]*:/i.test(target) || target.startsWith("#")) continue;
    const withoutAnchor = target.split("#")[0] ?? "";
    out.push({ target, resolved: posix.normalize(posix.join(posix.dirname(path), withoutAnchor)) });
  }
  return out;
}

test("every link and every backticked path in the generated documents exists in that app, in every combination", () => {
  let paths = 0;
  let links = 0;
  for (const combination of goldenCombinations()) {
    const files = generateApp(goldenOptions(combination)).files;
    const manifest: { dependencies: Record<string, string>; devDependencies: Record<string, string> } = JSON.parse(
      files.get("package.json") ?? "",
    );
    const packages = new Set(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }));
    for (const [path, content] of files) {
      if (!isDocument(path)) continue;
      const where = `${goldenKey(combination)}: ${path}`;
      for (const token of codePaths(content, packages)) {
        paths += 1;
        assert.ok(exists(files, token), `${where} mentions \`${token}\`, which the app does not have`);
      }
      for (const { target, resolved } of linkTargets(path, content)) {
        links += 1;
        assert.ok(!resolved.startsWith(".."), `${where} links outside the app: ${target}`);
        assert.ok(exists(files, resolved), `${where} links to ${target}, which the app does not have`);
      }
    }
  }
  assert.ok(paths > 500 && links > 50, `the scan found the paths (${paths}) and links (${links})`);
});

test("the documents name only pnpm commands the app has", () => {
  const builtIn = new Set(["install", "add", "exec", "dlx"]);
  for (const combination of goldenCombinations()) {
    const files = generateApp(goldenOptions(combination)).files;
    const manifest: { scripts: Record<string, string> } = JSON.parse(files.get("package.json") ?? "");
    for (const [path, content] of files) {
      if (!isDocument(path) && path !== ".github/workflows/ci.yml") continue;
      // In inline code, at the start of a line of a code block, or after `run:` in the workflow.
      for (const match of content.matchAll(/(?:`|^\s*|run: )pnpm ([a-z][a-z0-9:-]*)/gm)) {
        const command = match[1] ?? "";
        assert.ok(
          builtIn.has(command) || command in manifest.scripts,
          `${goldenKey(combination)}: ${path} names \`pnpm ${command}\`, which the app does not have`,
        );
      }
    }
  }
});

test("AGENTS.md points to every guide, and the guides exist, in every combination", () => {
  for (const combination of goldenCombinations()) {
    const files = generateApp(goldenOptions(combination)).files;
    const agents = files.get("AGENTS.md") ?? "";
    for (const guide of GUIDES) {
      assert.ok(files.has(guide), `${goldenKey(combination)}: ${guide} exists`);
      assert.ok(agents.includes(`](${guide})`), `${goldenKey(combination)}: AGENTS.md links ${guide}`);
    }
    assert.match(agents, /\| `pnpm evidence` \|/, `${goldenKey(combination)}: AGENTS.md lists pnpm evidence`);
    assert.match(files.get("README.md") ?? "", /\| `pnpm evidence` \|/, `${goldenKey(combination)}: README lists it`);
  }
});

test("a mode's documents never mention a file that only another mode has", () => {
  const apps = AVAILABLE.auth.map((auth) => ({
    auth,
    files: generateApp(normalizeOptions({ name: "sample-app", auth })).files,
  }));
  for (const { auth, files } of apps) {
    // Files of the other modes that this app does not have, and the folders that hold only those.
    const foreign = new Set<string>();
    for (const other of apps) {
      if (other.auth === auth) continue;
      for (const path of other.files.keys()) {
        if (files.has(path)) continue;
        foreign.add(path);
        const parts = path.split("/");
        for (let end = 1; end < parts.length; end += 1) {
          const folder = parts.slice(0, end).join("/");
          if (!exists(files, folder)) foreign.add(`${folder}/`);
        }
      }
    }
    for (const [path, content] of files) {
      if (!isDocument(path)) continue;
      for (const name of foreign) {
        assert.ok(!content.includes(`\`${name}`), `${auth}: ${path} mentions ${name}, which only another mode has`);
      }
    }
  }
});

test("the guide to replace the demo names the demo's own files and how to find what is left", () => {
  const demo: Record<string, readonly string[]> = {
    none: ["lib/catalog/repository.ts", "app/api/entries/route.ts", "messages/pt-PT/catalog.json", "e2e/catalog.spec.ts", "scripts/lib/seed-data.ts"],
    anonymous: ["lib/items/repository.ts", "app/api/items/route.ts", "messages/pt-PT/items.json", "e2e/items.spec.ts", "scripts/db-prune.ts"],
    "better-auth": ["lib/items/repository.ts", "app/api/items/route.ts", "messages/pt-PT/items.json", "e2e/items.spec.ts", "e2e/auth.spec.ts"],
  };
  for (const auth of AVAILABLE.auth) {
    const guide = generateApp(normalizeOptions({ name: "sample-app", auth })).files.get("docs/replace-the-demo.md") ?? "";
    for (const path of demo[auth] ?? []) assert.ok(guide.includes(`\`${path}\``), `${auth}: the guide names ${path}`);
    const search = /^grep -rnIE '.+' \. (--exclude\S+ ?)+$/m.exec(guide)?.[0] ?? "";
    assert.ok(search.includes("--exclude-dir=node_modules") && search.includes("--exclude-dir=drizzle"), `${auth}: search`);
    // `--exclude-dir` matches a folder name at any depth, so excluding `evidence` would also skip `e2e/evidence/`.
    assert.ok(!search.includes("--exclude-dir=evidence"), `${auth}: the search still reads the evidence flow`);
    for (const command of ["pnpm check", "pnpm test:e2e", "pnpm evidence"]) assert.ok(guide.includes(command), `${auth}: ${command}`);
  }
});
