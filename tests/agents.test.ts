import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { BEGIN_PREFIX, END_MARKER, EXIT, run } from "../scripts/install-agents.ts";
import { type DescribeOutput, listTree, parseOutput, readTree, REPO_ROOT, stamp, tempDir } from "./helpers.ts";

const INSTALLER = join(REPO_ROOT, "scripts", "install-agents.ts");
const TEMPLATE = readFileSync(join(REPO_ROOT, "agents", "stamp.md"), "utf8");
const VERSION = (JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as { version: string }).version;
const CHECKOUT = REPO_ROOT.replace(/[\\/]+$/, "");
const CLI = `${process.platform === "win32" ? CHECKOUT.replaceAll("\\", "/") : CHECKOUT}/src/cli.ts`;

const FILES = {
  claude: ".claude/rules/stamp.md",
  codex: ".codex/AGENTS.md",
  antigravity: ".gemini/AGENTS.md",
} as const;

/** A home folder where all three agents have been started once. */
function agentHome(t: { after: (fn: () => void) => void }): string {
  const home = tempDir(t);
  for (const dir of [".claude", ".codex", ".gemini"]) mkdirSync(join(home, dir));
  return home;
}

function install(home: string, ...argv: string[]): ReturnType<typeof run> {
  return run(["--home", home, ...argv]);
}

function read(home: string, path: string): string {
  return readFileSync(join(home, path), "utf8");
}

function countBlocks(content: string): number {
  return content.split("\n").filter((line) => line.startsWith(BEGIN_PREFIX)).length;
}

test("a fresh install writes the instruction for every agent, with this checkout's path and version", (t) => {
  const home = agentHome(t);
  const result = install(home);
  assert.equal(result.exitCode, EXIT.ok, result.stderr);
  assert.deepEqual(listTree(home), Object.values(FILES).sort());
  for (const path of Object.values(FILES)) {
    const content = read(home, path);
    assert.equal(countBlocks(content), 1, path);
    assert.ok(content.startsWith(`${BEGIN_PREFIX} version=${VERSION} -->\n`), path);
    assert.ok(content.endsWith(`${END_MARKER}\n`), path);
    assert.ok(content.includes(`node "${CLI}" describe --json`), path);
    assert.ok(content.includes(`Stamp ${VERSION} at \`${CLI.replace(/\/src\/cli\.ts$/, "")}\``), path);
    assert.ok(!content.includes("{{"), `${path} has no placeholder left`);
  }
});

test("--agent installs only the agents named", (t) => {
  const home = agentHome(t);
  assert.equal(install(home, "--agent", "codex", "--agent", "antigravity").exitCode, EXIT.ok);
  assert.deepEqual(listTree(home), [FILES.codex, FILES.antigravity].sort());
});

test("a second run changes nothing", (t) => {
  const home = agentHome(t);
  install(home);
  const before = readTree(home);
  const second = install(home);
  assert.equal(second.exitCode, EXIT.ok);
  assert.match(second.stdout, /already up to date/);
  assert.doesNotMatch(second.stdout, /installed|replaced/);
  assert.deepEqual(readTree(home), before);
});

test("content already in a shared file survives install and uninstall byte for byte", (t) => {
  const home = agentHome(t);
  const mine = "# My rules\n\n- Prefer small commits.\n";
  writeFileSync(join(home, FILES.codex), mine);
  writeFileSync(join(home, FILES.antigravity), "no trailing line break");
  writeFileSync(join(home, ".gemini", "GEMINI.md"), "Gemini CLI's own file\n");

  assert.equal(install(home).exitCode, EXIT.ok);
  const codex = read(home, FILES.codex);
  assert.ok(codex.startsWith(`${mine}\n${BEGIN_PREFIX}`), "the block is appended after the user's content");
  assert.ok(read(home, FILES.antigravity).startsWith(`no trailing line break\n\n${BEGIN_PREFIX}`));
  assert.equal(read(home, ".gemini/GEMINI.md"), "Gemini CLI's own file\n", "GEMINI.md is never touched");

  const result = install(home, "--uninstall");
  assert.equal(result.exitCode, EXIT.ok);
  assert.equal(read(home, FILES.codex), mine);
  assert.equal(read(home, FILES.antigravity), "no trailing line break\n");
  assert.deepEqual(listTree(home), [".gemini/AGENTS.md", ".gemini/GEMINI.md", FILES.codex].sort(), "Stamp's own file is gone");
});

test("a new version replaces the old block in place and keeps what surrounds it", (t) => {
  const home = agentHome(t);
  const old = [`${BEGIN_PREFIX} version=0.0.1 -->`, "Use Stamp 0.0.1 at /somewhere/old.", END_MARKER].join("\n");
  writeFileSync(join(home, FILES.codex), `Before.\n\n${old}\n\nAfter.\n`);

  const result = install(home, "--agent", "codex");
  assert.equal(result.exitCode, EXIT.ok);
  assert.match(result.stdout, new RegExp(`replaced Stamp 0\\.0\\.1 with ${VERSION.replaceAll(".", "\\.")}`));
  const content = read(home, FILES.codex);
  assert.equal(countBlocks(content), 1);
  assert.ok(!content.includes("/somewhere/old"));
  assert.ok(content.startsWith(`Before.\n\n${BEGIN_PREFIX} version=${VERSION} -->`));
  assert.ok(content.endsWith(`${END_MARKER}\n\nAfter.\n`));

  assert.equal(install(home, "--agent", "codex", "--uninstall").exitCode, EXIT.ok);
  assert.equal(read(home, FILES.codex), "Before.\n\nAfter.\n");
});

test("a file with Windows line endings keeps them", (t) => {
  const home = agentHome(t);
  writeFileSync(join(home, FILES.antigravity), "mine\r\n");
  install(home, "--agent", "antigravity");
  const content = read(home, FILES.antigravity);
  assert.ok(!/[^\r]\n/.test(content), "every line ends with \\r\\n");
  assert.equal(install(home, "--agent", "antigravity").stdout.includes("already up to date"), true);
  install(home, "--agent", "antigravity", "--uninstall");
  assert.equal(read(home, FILES.antigravity), "mine\r\n");
});

test("--dry-run reports the change and writes nothing", (t) => {
  const home = agentHome(t);
  writeFileSync(join(home, FILES.codex), "mine\n");
  const before = readTree(home);

  const dry = install(home, "--dry-run");
  assert.equal(dry.exitCode, EXIT.ok);
  assert.match(dry.stdout, /would install/);
  assert.match(dry.stdout, /Dry run: nothing was written/);
  assert.ok(dry.stdout.includes(`node "${CLI}" describe --json`), "shows the block it would write");
  assert.deepEqual(readTree(home), before);

  install(home);
  const installed = readTree(home);
  assert.match(install(home, "--uninstall", "--dry-run").stdout, /would remove/);
  assert.deepEqual(readTree(home), installed);
});

test("uninstall with nothing installed is a no-op", (t) => {
  const home = agentHome(t);
  const result = install(home, "--uninstall");
  assert.equal(result.exitCode, EXIT.ok);
  assert.match(result.stdout, /nothing to remove/);
  assert.deepEqual(listTree(home), []);
});

test("it refuses what it cannot do safely, and then writes nothing for any agent", (t) => {
  const cases: Array<[string, (home: string) => void, RegExp]> = [
    [
      "two blocks",
      (home) => writeFileSync(join(home, FILES.codex), `${BEGIN_PREFIX} -->\n${END_MARKER}\n${BEGIN_PREFIX} -->\n${END_MARKER}\n`),
      /not as one well-formed block/,
    ],
    ["begin without end", (home) => writeFileSync(join(home, FILES.codex), `${BEGIN_PREFIX} -->\nhalf\n`), /well-formed/],
    ["end before begin", (home) => writeFileSync(join(home, FILES.codex), `${END_MARKER}\n${BEGIN_PREFIX} -->\n`), /well-formed/],
    [
      "Codex override that hides AGENTS.md",
      (home) => writeFileSync(join(home, ".codex", "AGENTS.override.md"), "Override.\n"),
      /AGENTS\.override\.md exists and is not empty/,
    ],
    [
      "symbolic link",
      (home) => {
        writeFileSync(join(home, "elsewhere.md"), "mine\n");
        symlinkSync(join(home, "elsewhere.md"), join(home, FILES.codex));
      },
      /symbolic link/,
    ],
  ];
  for (const [label, prepare, message] of cases) {
    const home = agentHome(t);
    prepare(home);
    const before = readTree(home);
    const result = install(home);
    assert.equal(result.exitCode, EXIT.refused, label);
    assert.match(result.stderr, message, label);
    assert.equal(result.stdout, "", label);
    assert.deepEqual(readTree(home), before, `${label}: nothing written, not even for the other agents`);
  }
});

test("an agent whose configuration folder is missing is skipped, or refused when named", (t) => {
  const home = tempDir(t);
  mkdirSync(join(home, ".codex"));
  const all = install(home);
  assert.equal(all.exitCode, EXIT.ok);
  assert.match(all.stdout, /Claude Code: skipped/);
  assert.deepEqual(listTree(home), [FILES.codex]);

  const named = install(home, "--agent", "claude");
  assert.equal(named.exitCode, EXIT.refused);
  assert.match(named.stderr, /does not seem to be installed/);

  const none = tempDir(t);
  assert.equal(install(none).exitCode, EXIT.refused);
  assert.deepEqual(listTree(none), []);
  assert.equal(install(join(none, "missing")).exitCode, EXIT.refused, "--home must exist");
});

test("invalid arguments exit with 2 from the command line, and never prompt", (t) => {
  const home = agentHome(t);
  for (const argv of [["--agent", "cursor"], ["--agent"], ["--force"], ["--home", home, "--home", home]]) {
    const result = spawnSync(process.execPath, [INSTALLER, ...argv], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    assert.equal(result.status, EXIT.invalidArguments, argv.join(" "));
    assert.match(result.stderr, /^Error: /, argv.join(" "));
  }
  const ok = spawnSync(process.execPath, [INSTALLER, "--home", home, "--agent", "codex"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  assert.equal(ok.status, EXIT.ok, ok.stderr);
  assert.deepEqual(listTree(home), [FILES.codex]);
});

test("the instruction names every command describe lists and only option values describe knows", (t) => {
  const described = parseOutput<DescribeOutput & { commands: Array<{ name: string }>; afterCreate: string[] }>(
    stamp(tempDir(t), "describe", "--json"),
  );
  for (const command of described.commands) {
    assert.ok(TEMPLATE.includes(`node "{{STAMP_CLI}}" ${command.name}`), `mentions \`${command.name}\``);
  }

  const known = new Map(described.options.map((option) => [option.name, option.values]));
  // Flags of other commands the instruction runs, not of Stamp.
  const foreign = new Set(["--frozen-lockfile"]);
  const flags = [...TEMPLATE.matchAll(/(--[a-z][a-z-]*)(?:\s+([^\s`<"]+))?/g)];
  assert.ok(flags.some(([, flag]) => flag === "--auth"), "the check sees the options the instruction uses");
  for (const match of flags) {
    const [, flag = "", value] = match;
    if (foreign.has(flag)) continue;
    assert.ok(known.has(flag), `${flag} is an option describe lists`);
    const values = known.get(flag);
    if (value !== undefined && !value.startsWith("--") && values !== undefined) {
      assert.ok(values.includes(value), `${flag} ${value} is a value describe lists`);
    }
  }
  // The steps after `create` are the ones describe recommends, in the same order.
  assert.deepEqual(described.afterCreate, [
    "cd <name>",
    "pnpm install --frozen-lockfile",
    "pnpm setup:local",
    "pnpm check",
    "pnpm dev",
  ]);
  const positions = described.afterCreate.map((step) => TEMPLATE.indexOf(`\`${step}\``));
  for (const [index, step] of described.afterCreate.entries()) assert.ok((positions[index] ?? -1) >= 0, step);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "in the order describe gives");
});

test("the instruction stays generic: no path of this machine, no hosting provider, no option list", () => {
  assert.ok(!TEMPLATE.includes(CHECKOUT), "no path of this checkout");
  assert.ok(!TEMPLATE.includes(homedir()), "no home folder");
  assert.doesNotMatch(TEMPLATE, /(^|[\s`"(])(\/Users\/|\/home\/|[A-Za-z]:\\)/m, "no absolute path");
  assert.doesNotMatch(TEMPLATE, /railway/i, "hosting targets come from describe");
  for (const value of ["better-auth", "anonymous", "pt-PT"]) {
    assert.ok(!TEMPLATE.includes(value), `option value ${value} comes from describe`);
  }
});
