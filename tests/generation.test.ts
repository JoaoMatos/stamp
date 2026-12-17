import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { compare, hashFiles, treeHash } from "../src/files.ts";
import { generate } from "../src/generate.ts";
import { goldenCombinations, goldenKey, goldenOptions } from "../src/golden.ts";
import { createIgnoreMatcher } from "../src/ignore.ts";
import { IGNORE_PATTERNS, KEEP_PATTERNS, PACKAGE_MANAGER } from "../src/manifest.ts";
import { AVAILABLE, normalizeOptions, type Options } from "../src/options.ts";
import { generateApp } from "../src/record.ts";
import { CLI_PATH, type CreateOutput, readTree, REPO_ROOT, tempDir } from "./helpers.ts";

const BASE: Options = normalizeOptions({ name: "sample-app", auth: "anonymous" });

function changedPaths(a: Options, b: Options): string[] {
  const first = generateApp(a).files;
  const second = generateApp(b).files;
  assert.deepEqual([...first.keys()], [...second.keys()], "the same set of files");
  return [...first.keys()].filter((path) => first.get(path) !== second.get(path));
}

test("generating twice gives the same files, bytes and hash", () => {
  const first = generateApp(BASE);
  const second = generateApp(BASE);
  assert.deepEqual([...first.files], [...second.files]);
  assert.equal(first.record.treeHash, second.record.treeHash);
});

test("the result does not depend on time zone, system language or working directory", (t) => {
  const environments = [
    { TZ: "UTC", LANG: "C", LC_ALL: "C" },
    { TZ: "Pacific/Kiritimati", LANG: "tr_TR.UTF-8", LC_ALL: "tr_TR.UTF-8" },
    { TZ: "America/Los_Angeles", LANG: "ja_JP.UTF-8", LC_ALL: "ja_JP.UTF-8" },
  ];
  const hashes = environments.map((variables) => {
    const result = spawnSync(
      process.execPath,
      [CLI_PATH, "create", "sample-app", "--auth", "anonymous", "--dry-run", "--json"],
      { cwd: tempDir(t), encoding: "utf8", env: { ...process.env, ...variables } },
    );
    assert.equal(result.status, 0, result.stderr);
    const output: CreateOutput = JSON.parse(result.stdout);
    return output.treeHash;
  });
  assert.equal(new Set(hashes).size, 1, hashes.join(" vs "));
  assert.equal(hashes[0], generateApp(BASE).record.treeHash);
});

test("paths are sorted by code unit, relative, and free of template markers", () => {
  const paths = [...generateApp(BASE).files.keys()];
  assert.deepEqual(paths, [...paths].sort(compare));
  for (const path of paths) {
    const parts = path.split("/");
    assert.ok(!path.startsWith("/") && !path.includes("\\"), path);
    assert.ok(!parts.some((part) => part === "" || part === "." || part === ".."), path);
    assert.ok(!parts.some((part) => part.startsWith("dot_") || part === "_parts"), path);
  }
});

test("every file is LF text with one final newline and no unresolved token", () => {
  for (const [path, content] of generateApp(BASE).files) {
    assert.ok(!content.includes("\r"), `${path} has a carriage return`);
    assert.ok(content.endsWith("\n") && !content.endsWith("\n\n"), `${path} must end with one newline`);
    assert.ok(!/__STAMP_[A-Z_]+__/.test(content), `${path} has an unresolved token`);
  }
});

test("nothing from the machine that generated it leaks into the app", () => {
  for (const [path, content] of generateApp(BASE).files) {
    assert.ok(!content.includes(homedir()), `${path} contains the home directory`);
    assert.ok(!content.includes(REPO_ROOT), `${path} contains the generator's path`);
    assert.ok(!/\/(Users|home)\/[A-Za-z0-9._-]+\//.test(content), `${path} contains a user path`);
  }
});

test("the record lists every file with its hash, and the tree hash follows from them", () => {
  const { files, record } = generateApp(BASE);
  const generated = new Map(files);
  generated.delete("stamp.json");
  assert.deepEqual(record.files, hashFiles(generated));
  assert.equal(record.treeHash, treeHash(record.files));
  assert.deepEqual(record.options, BASE);
  assert.equal(files.get("stamp.json"), `${JSON.stringify(record, null, 2)}\n`);
});

test("every dependency is pinned to an exact version and the package manager is fixed", () => {
  const manifest = JSON.parse(generateApp(BASE).files.get("package.json") ?? "");
  assert.equal(manifest.packageManager, PACKAGE_MANAGER);
  assert.match(manifest.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
  for (const [name, version] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) {
    assert.match(String(version), /^\d+\.\d+\.\d+$/, name);
  }
});

test("the stored lockfile matches the dependencies the app declares", () => {
  const files = generateApp(BASE).files;
  const manifest = JSON.parse(files.get("package.json") ?? "");
  const lock = files.get("pnpm-lock.yaml") ?? "";
  const importer = lock.slice(lock.indexOf("importers:"), lock.indexOf("\npackages:"));

  const declared = { ...manifest.dependencies, ...manifest.devDependencies };
  for (const [name, version] of Object.entries(declared)) {
    const quoted = /^[a-z0-9-]+$/.test(name) ? name : `'${name}'`;
    assert.ok(
      importer.includes(`      ${quoted}:\n        specifier: ${version}\n`),
      `${name}@${version} is not what the lockfile was resolved for`,
    );
  }
  const locked = importer.match(/^ {6}\S.*:$/gm) ?? [];
  assert.equal(locked.length, Object.keys(declared).length, "the lockfile has no extra direct dependency");
});

test("the name changes only the files that show it", () => {
  const renamed = normalizeOptions({ name: "another-name", auth: "anonymous" });
  assert.deepEqual(changedPaths(BASE, renamed), [
    "AGENTS.md",
    "README.md",
    "app/[lang]/layout.tsx",
    "package.json",
    "stamp.json",
  ]);
});

test("the starting language changes one line of configuration and nothing else", () => {
  const english = normalizeOptions({ name: BASE.name, auth: "anonymous", locale: "en" });
  assert.deepEqual(changedPaths(BASE, english), ["lib/i18n/config.ts", "stamp.json"]);
  for (const options of [BASE, english]) {
    const files = generateApp(options).files;
    assert.ok(files.has("messages/en/common.json") && files.has("messages/pt-PT/common.json"));
  }
});

test("the ignore list in .gitignore is the one verify uses, and every pattern is supported", () => {
  const gitignore = generateApp(BASE).files.get(".gitignore") ?? "";
  assert.deepEqual(gitignore.trimEnd().split("\n"), [...IGNORE_PATTERNS, ...KEEP_PATTERNS.map((p) => `!${p}`)]);

  const ignored = createIgnoreMatcher(IGNORE_PATTERNS, KEEP_PATTERNS);
  assert.ok(ignored("node_modules", true));
  assert.ok(ignored("node_modules/next/package.json", false));
  assert.ok(ignored("packages/a/node_modules", true));
  assert.ok(ignored(".next", true));
  assert.ok(!ignored("docs/.next", true), "anchored patterns match the project root only");
  assert.ok(ignored(".env", false) && ignored(".env.local", false) && ignored(".env.production.local", false));
  assert.ok(!ignored(".env.example", false), "the example file is kept");
  assert.ok(ignored("tsconfig.tsbuildinfo", false) && ignored("next-env.d.ts", false));
  assert.ok(!ignored("app/page.tsx", false) && !ignored("node_modules", false));
});

test("the example environment file holds placeholders only, and no real one is generated", () => {
  const files = generateApp(BASE).files;
  const example = files.get(".env.example") ?? "";
  const values = example.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
  assert.deepEqual(values, ["DATABASE_URL=postgres://app:change-me@127.0.0.1:5432/app", "PORT=3000"]);
  assert.deepEqual(
    [...files.keys()].filter((path) => path.startsWith(".env")),
    [".env.example"],
  );
});

test("AGENTS.md stays short: at most 100 lines before the block Next.js maintains", () => {
  const agents = generateApp(BASE).files.get("AGENTS.md") ?? "";
  const own = agents.slice(0, agents.indexOf("<!-- BEGIN:nextjs-agent-rules -->"));
  assert.ok(own.length > 0 && own.length < agents.length);
  assert.ok(own.split("\n").length <= 100, `${own.split("\n").length} lines`);
});

test("every app ships its lockfile, so installing never resolves dependencies", () => {
  const lock = generate(BASE).get("pnpm-lock.yaml") ?? "";
  assert.match(lock, /^lockfileVersion: /);
});

test("the stored reference hashes match what this version generates", () => {
  const stored = JSON.parse(readFileSync(join(REPO_ROOT, "golden", "hashes.json"), "utf8"));
  const current: Record<string, string> = {};
  for (const combination of goldenCombinations()) {
    current[goldenKey(combination)] = generateApp(goldenOptions(combination)).record.treeHash;
  }
  assert.deepEqual(current, stored, "Output changed. If intended, run `pnpm update:golden` and review the diff.");
});

test("the stored reference apps match what this version generates, byte for byte", () => {
  for (const auth of AVAILABLE.auth) {
    const dir = join(REPO_ROOT, "golden", "apps", auth);
    assert.ok(existsSync(dir), `golden/apps/${auth} is missing. Run \`pnpm update:golden\`.`);
    const expected = generateApp(goldenOptions({ auth, deploy: "none", locale: "pt-PT" })).files;
    const stored = readTree(dir);
    assert.deepEqual([...stored.keys()], [...expected.keys()], `golden/apps/${auth}: file list`);
    for (const [path, content] of expected) {
      assert.equal(stored.get(path), content, `golden/apps/${auth}/${path}`);
    }
  }
});
