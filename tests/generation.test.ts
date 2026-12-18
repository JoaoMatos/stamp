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

/** One app per identity mode. What must hold for every app is checked on all of them. */
const MODES: readonly Options[] = AVAILABLE.auth.map((auth) => normalizeOptions({ name: "sample-app", auth }));

function manifestOf(options: Options): {
  packageManager: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
} {
  return JSON.parse(generateApp(options).files.get("package.json") ?? "");
}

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
  for (const options of MODES) {
    const paths = [...generateApp(options).files.keys()];
    assert.deepEqual(paths, [...paths].sort(compare));
    for (const path of paths) {
      const parts = path.split("/");
      assert.ok(!path.startsWith("/") && !path.includes("\\"), path);
      assert.ok(!parts.some((part) => part === "" || part === "." || part === ".."), path);
      assert.ok(!parts.some((part) => part.startsWith("dot_") || part === "_parts"), path);
    }
  }
});

test("every file is LF text with one final newline and no unresolved token", () => {
  for (const options of MODES) {
    for (const [path, content] of generateApp(options).files) {
      const where = `${options.auth}: ${path}`;
      assert.ok(!content.includes("\r"), `${where} has a carriage return`);
      assert.ok(content.endsWith("\n") && !content.endsWith("\n\n"), `${where} must end with one newline`);
      assert.ok(!/__STAMP_[A-Z_]+__/.test(content), `${where} has an unresolved token`);
    }
  }
});

test("nothing from the machine that generated it leaks into the app", () => {
  for (const options of MODES) {
    for (const [path, content] of generateApp(options).files) {
      const where = `${options.auth}: ${path}`;
      assert.ok(!content.includes(homedir()), `${where} contains the home directory`);
      assert.ok(!content.includes(REPO_ROOT), `${where} contains the generator's path`);
      assert.ok(!/\/(Users|home)\/[A-Za-z0-9._-]+\//.test(content), `${where} contains a user path`);
    }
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
  for (const options of MODES) {
    const manifest = manifestOf(options);
    assert.equal(manifest.packageManager, PACKAGE_MANAGER);
    assert.match(manifest.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
    for (const [name, version] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) {
      assert.match(version, /^\d+\.\d+\.\d+$/, `${options.auth}: ${name}`);
    }
  }
});

test("the stored lockfile matches the dependencies the app declares", () => {
  for (const options of MODES) {
    const manifest = manifestOf(options);
    const lock = generateApp(options).files.get("pnpm-lock.yaml") ?? "";
    const importer = lock.slice(lock.indexOf("importers:"), lock.indexOf("\npackages:"));

    const declared = { ...manifest.dependencies, ...manifest.devDependencies };
    for (const [name, version] of Object.entries(declared)) {
      const quoted = /^[a-z0-9-]+$/.test(name) ? name : `'${name}'`;
      assert.ok(
        importer.includes(`      ${quoted}:\n        specifier: ${version}\n`),
        `${options.auth}: ${name}@${version} is not what the lockfile was resolved for`,
      );
    }
    const locked = importer.match(/^ {6}\S.*:$/gm) ?? [];
    assert.equal(locked.length, Object.keys(declared).length, `${options.auth}: no extra direct dependency`);
  }
});

test("the name changes only the files that show it", () => {
  for (const options of MODES) {
    const renamed = normalizeOptions({ name: "another-name", auth: options.auth });
    assert.deepEqual(
      changedPaths(options, renamed),
      ["AGENTS.md", "README.md", "app/[lang]/layout.tsx", "package.json", "stamp.json"],
      options.auth,
    );
  }
});

test("the starting language changes one line of configuration and nothing else", () => {
  for (const options of MODES) {
    const english = normalizeOptions({ name: options.name, auth: options.auth, locale: "en" });
    assert.deepEqual(changedPaths(options, english), ["lib/i18n/config.ts", "stamp.json"], options.auth);
    for (const variant of [options, english]) {
      const files = generateApp(variant).files;
      assert.ok(files.has("messages/en/common.json") && files.has("messages/pt-PT/common.json"));
    }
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
  assert.ok(ignored("evidence", true) && ignored("evidence/01-catalogue.png", false), "pnpm evidence output");
  assert.ok(!ignored("e2e/evidence/flow.ts", false), "the evidence flow itself is code");
});

test("every app has `pnpm evidence`, with its own port, flow and an output folder Git ignores", () => {
  const ignored = createIgnoreMatcher(IGNORE_PATTERNS, KEEP_PATTERNS);
  for (const options of MODES) {
    const files = generateApp(options).files;
    assert.equal(manifestOf(options).scripts["evidence"], "node scripts/evidence.ts", options.auth);
    for (const path of ["scripts/evidence.ts", "playwright.evidence.config.ts", "e2e/evidence/capture.ts", "e2e/evidence/flow.ts"]) {
      assert.ok(files.has(path), `${options.auth}: ${path}`);
    }
    // The main test run must not pick the flow up: it is not a *.spec.ts file.
    assert.ok(![...files.keys()].some((path) => /^e2e\/evidence\/.*\.(spec|test)\.ts$/.test(path)), options.auth);
    assert.match(files.get("e2e/support/env.ts") ?? "", /EVIDENCE_PORT = Number\(process\.env\["EVIDENCE_PORT"\] \?\? 3200\)/);
    assert.match(files.get("e2e/evidence/capture.ts") ?? "", /join\(process\.cwd\(\), "evidence"\)/);
    assert.ok(ignored("evidence", true) && !ignored("e2e/evidence", true));
  }
});

test("every app has the same CI workflow, in every combination: no secrets, minimal permissions, no deploy", () => {
  const workflows = new Set(
    goldenCombinations().map((combination) => generateApp(goldenOptions(combination)).files.get(".github/workflows/ci.yml")),
  );
  assert.equal(workflows.size, 1, "identical across identity modes, deploy targets and languages");
  const [workflow = ""] = [...workflows];
  assert.match(workflow, /^permissions:\n  contents: read\n/m);
  const steps = workflow.replace(/^\s*#.*\n/gm, "");
  assert.doesNotMatch(steps, /secrets\.|deploy|docker (push|login)|GITHUB_TOKEN/i);
  for (const step of ["pnpm install --frozen-lockfile", "pnpm check", "pnpm setup:local", "pnpm test:e2e"]) {
    assert.match(workflow, new RegExp(`- run: ${step}\n`), step);
  }
  for (const action of workflow.matchAll(/uses: (\S+)/g)) assert.match(action[1] ?? "", /^[a-z-]+\/[a-z-]+@v\d+$/);
  assert.match(workflow, /uses: actions\/upload-artifact@v\d+\n\s+if: failure\(\)/);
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

test("AGENTS.md stays short: at most 100 lines in every combination, the Next.js block included", () => {
  for (const combination of goldenCombinations()) {
    const agents = generateApp(goldenOptions(combination)).files.get("AGENTS.md") ?? "";
    assert.ok(agents.includes("<!-- BEGIN:nextjs-agent-rules -->"), goldenKey(combination));
    const lines = agents.trimEnd().split("\n").length;
    assert.ok(lines <= 100, `${goldenKey(combination)}: ${lines} lines`);
  }
});

test("every app ships its lockfile, so installing never resolves dependencies", () => {
  const lock = generate(BASE).get("pnpm-lock.yaml") ?? "";
  assert.match(lock, /^lockfileVersion: /);
});

test("each identity mode carries only what it needs", () => {
  const [none, anonymous, betterAuth] = (["none", "anonymous", "better-auth"] as const).map((auth) => {
    const options = normalizeOptions({ name: "sample-app", auth });
    return { manifest: manifestOf(options), paths: [...generateApp(options).files.keys()] };
  });
  assert.ok(none !== undefined && anonymous !== undefined && betterAuth !== undefined);

  // A public catalogue has no identity code, no list API and no sign-in library.
  assert.deepEqual(
    none.paths.filter((path) => /^(lib\/(identity|auth|items)|app\/api\/(items|auth))\//.test(path)),
    [],
  );
  assert.deepEqual(none.manifest.dependencies, anonymous.manifest.dependencies);
  assert.ok("db:seed" in none.manifest.scripts && !("db:prune" in none.manifest.scripts));

  assert.ok("db:prune" in anonymous.manifest.scripts && !("db:seed" in anonymous.manifest.scripts));
  assert.deepEqual(anonymous.paths.filter((path) => path.startsWith("lib/auth/")), []);

  // Accounts add exactly one dependency.
  const added = Object.keys(betterAuth.manifest.dependencies).filter(
    (name) => !(name in anonymous.manifest.dependencies),
  );
  assert.deepEqual(added, ["better-auth"]);
  assert.ok(!("db:seed" in betterAuth.manifest.scripts) && !("db:prune" in betterAuth.manifest.scripts));
});

test(".env.example holds placeholders only, never a usable secret", () => {
  const placeholders = new Set([
    "postgres://app:change-me@127.0.0.1:5432/app",
    "3000",
    "change-me",
    "https://app.example.com",
  ]);
  for (const options of MODES) {
    const example = generateApp(options).files.get(".env.example") ?? "";
    const values = example
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("#"))
      .map((line) => line.slice(line.indexOf("=") + 1));
    assert.ok(values.length >= 2, options.auth);
    for (const value of values) assert.ok(placeholders.has(value), `${options.auth}: unexpected value in .env.example`);
  }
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
