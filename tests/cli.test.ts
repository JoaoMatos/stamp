import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { EXIT, StampError } from "../src/errors.ts";
import { AUTH_MODES, AVAILABLE, DEPLOY_TARGETS, LOCALES, normalizeOptions } from "../src/options.ts";
import {
  CLI_PATH,
  type CreateOutput,
  type DescribeOutput,
  type ErrorOutput,
  listTree,
  parseOutput,
  stamp,
  tempDir,
  type VerifyOutput,
} from "./helpers.ts";

const CREATE = ["--auth", "anonymous"];

test("create refuses names that are not a plain lowercase folder name", (t) => {
  const cwd = tempDir(t);
  const invalid = [
    "Lista",
    "lista_demo",
    "-lista",
    "lista-",
    "lista--demo",
    "1lista",
    "../lista",
    "a/b",
    "a\\b",
    "/tmp/lista",
    ".",
    "..",
    "con",
    "a".repeat(41),
    "lista demo",
    "listá",
  ];
  for (const name of invalid) {
    const result = stamp(cwd, "create", name, ...CREATE, "--json");
    assert.equal(result.exitCode, EXIT.invalidArguments, name);
    assert.equal(parseOutput<ErrorOutput>(result).error.code, "invalid_arguments", name);
  }
  assert.deepEqual(readdirSync(cwd), [], "nothing was written");
});

test("create refuses a destination that already exists, whatever it is", (t) => {
  const cwd = tempDir(t);
  mkdirSync(join(cwd, "folder"));
  writeFileSync(join(cwd, "folder", "keep.txt"), "mine\n");
  writeFileSync(join(cwd, "file"), "mine\n");
  mkdirSync(join(cwd, "elsewhere"));
  symlinkSync(join(cwd, "elsewhere"), join(cwd, "link"));
  symlinkSync(join(cwd, "missing-target"), join(cwd, "dangling"));
  const before = listTree(cwd);

  for (const name of ["folder", "file", "link", "dangling"]) {
    const result = stamp(cwd, "create", name, ...CREATE, "--json");
    assert.equal(result.exitCode, EXIT.invalidDestination, name);
    assert.equal(parseOutput<ErrorOutput>(result).error.code, "invalid_destination", name);
  }
  assert.deepEqual(listTree(cwd), before, "existing files are untouched and nothing was added");
  assert.deepEqual(readdirSync(join(cwd, "elsewhere")), [], "nothing was written through the symlink");
});

test("create refuses unknown, repeated, valueless and missing options before writing", (t) => {
  const cwd = tempDir(t);
  const cases: Array<[string, string[]]> = [
    ["unknown option", ["create", "app", ...CREATE, "--database", "sqlite"]],
    ["single dash", ["create", "app", ...CREATE, "-j"]],
    ["repeated option", ["create", "app", "--auth", "anonymous", "--auth", "anonymous"]],
    ["missing value", ["create", "app", "--auth"]],
    ["value on a flag", ["create", "app", ...CREATE, "--json=yes"]],
    ["missing required --auth", ["create", "app"]],
    ["invalid --auth", ["create", "app", "--auth", "oauth"]],
    ["invalid --locale", ["create", "app", ...CREATE, "--locale", "pt-BR"]],
    ["invalid --deploy", ["create", "app", ...CREATE, "--deploy", "vercel"]],
    ["two names", ["create", "app", "other", ...CREATE]],
    ["no name", ["create", ...CREATE]],
    ["unknown command", ["build", "app"]],
  ];
  for (const [label, argv] of cases) {
    assert.equal(stamp(cwd, ...argv).exitCode, EXIT.invalidArguments, label);
  }
  assert.deepEqual(readdirSync(cwd), []);
});

test("an error says what is accepted and shows a working example", (t) => {
  const cwd = tempDir(t);
  const error = parseOutput<ErrorOutput>(stamp(cwd, "create", "app", "--json")).error;
  assert.match(error.message, /--auth/);
  assert.deepEqual(error.accepted, ["none", "anonymous", "better-auth"]);
  assert.match(error.example ?? "", /^stamp create /);
});

test("every value in the 0.1 contract is available, so nothing is refused as planned", () => {
  assert.deepEqual(AVAILABLE.auth, AUTH_MODES);
  assert.deepEqual(AVAILABLE.deploy, DEPLOY_TARGETS);
  assert.deepEqual(AVAILABLE.locale, LOCALES);
});

test("a value in the contract that this version cannot generate is refused as planned, with what is available", () => {
  const narrower = { auth: ["none", "anonymous"], deploy: ["none"], locale: ["pt-PT"] } as const;
  const cases: Array<["auth" | "deploy" | "locale", Parameters<typeof normalizeOptions>[0]]> = [
    ["auth", { name: "app", auth: "better-auth" }],
    ["deploy", { name: "app", auth: "none", deploy: "railway" }],
    ["locale", { name: "app", auth: "none", locale: "en" }],
  ];
  for (const [option, raw] of cases) {
    assert.throws(
      () => normalizeOptions(raw, narrower),
      (error: unknown) => {
        assert.ok(error instanceof StampError, option);
        assert.equal(error.exitCode, EXIT.invalidArguments, option);
        assert.match(error.message, new RegExp(`^--${option} \\S+ is planned but not available in this version`), option);
        assert.deepEqual(error.details.accepted, narrower[option]);
        return true;
      },
    );
  }
  // A value outside the contract is invalid, not planned.
  assert.throws(() => normalizeOptions({ name: "app", auth: "oauth" }, narrower), /Invalid value "oauth" for --auth/);
  // The same inputs pass with what this version really has.
  for (const [, raw] of cases) assert.doesNotThrow(() => normalizeOptions(raw));
});

test("--deploy railway creates the app with the Railway files, and verify accepts it", (t) => {
  const cwd = tempDir(t);
  const result = stamp(cwd, "create", "app", "--auth", "better-auth", "--deploy", "railway", "--json");
  assert.equal(result.exitCode, EXIT.ok);
  assert.equal(parseOutput<CreateOutput>(result).options.deploy, "railway");
  assert.ok(existsSync(join(cwd, "app", ".railway", "railway.ts")));
  assert.ok(existsSync(join(cwd, "app", "docs", "deploy", "railway.md")));

  const verify = stamp(cwd, "verify", "app", "--json");
  assert.equal(verify.exitCode, EXIT.ok);
  assert.equal(parseOutput<VerifyOutput>(verify).ok, true);
});

test("errors go to stdout as JSON with --json, and to stderr as text without", (t) => {
  const cwd = tempDir(t);
  const json = stamp(cwd, "create", "Bad", ...CREATE, "--json");
  assert.equal(json.stderr, "");
  assert.equal(parseOutput<ErrorOutput>(json).ok, false);

  const text = stamp(cwd, "create", "Bad", ...CREATE);
  assert.equal(text.stdout, "");
  assert.match(text.stderr, /^Error: Invalid app name/);
  assert.match(text.stderr, /Example: stamp create/);
});

test("--dry-run reports the same result as a real run and writes nothing", (t) => {
  const cwd = tempDir(t);
  const dry = parseOutput<CreateOutput>(stamp(cwd, "create", "app", ...CREATE, "--dry-run", "--json"));
  assert.equal(dry.dryRun, true);
  assert.deepEqual(readdirSync(cwd), []);

  const real = parseOutput<CreateOutput>(stamp(cwd, "create", "app", ...CREATE, "--json"));
  assert.equal(real.dryRun, false);
  assert.equal(real.treeHash, dry.treeHash);
  assert.equal(real.files, dry.files);
  assert.deepEqual(listTree(join(cwd, "app")), dry.fileList);
});

test("create writes the app, reports the next commands and leaves no temporary folder", (t) => {
  const cwd = tempDir(t);
  const result = stamp(cwd, "create", "lista-demo", ...CREATE, "--locale", "en", "--json");
  assert.equal(result.exitCode, EXIT.ok);

  const output = parseOutput<CreateOutput>(result);
  assert.deepEqual(output.options, { name: "lista-demo", auth: "anonymous", deploy: "none", locale: "en" });
  assert.equal(output.path, join(cwd, "lista-demo"));
  assert.deepEqual(output.next, [
    "cd lista-demo",
    "pnpm install --frozen-lockfile",
    "pnpm setup:local",
    "pnpm check",
    "pnpm dev",
  ]);
  assert.match(output.treeHash, /^sha256-[0-9a-f]{64}$/);
  assert.deepEqual(readdirSync(cwd), ["lista-demo"]);
  assert.ok(existsSync(join(cwd, "lista-demo", "stamp.json")));
  assert.ok(!existsSync(join(cwd, "lista-demo", ".git")), "Stamp does not run Git");
});

test("verify accepts an untouched app and ignores what Git ignores", (t) => {
  const cwd = tempDir(t);
  stamp(cwd, "create", "app", ...CREATE);
  const app = join(cwd, "app");
  mkdirSync(join(app, "node_modules", "left-pad"), { recursive: true });
  writeFileSync(join(app, "node_modules", "left-pad", "index.js"), "");
  mkdirSync(join(app, ".next"));
  writeFileSync(join(app, ".next", "trace"), "");
  writeFileSync(join(app, ".env.local"), "DATABASE_URL=postgres://local\n");
  writeFileSync(join(app, "next-env.d.ts"), "");
  writeFileSync(join(app, "tsconfig.tsbuildinfo"), "");
  mkdirSync(join(app, ".git"));
  writeFileSync(join(app, ".git", "HEAD"), "");

  const result = stamp(cwd, "verify", "app", "--json");
  assert.equal(result.exitCode, EXIT.ok);
  assert.equal(parseOutput<VerifyOutput>(result).ok, true);
});

test("verify reports missing, changed and extra files, and writes nothing", (t) => {
  const cwd = tempDir(t);
  stamp(cwd, "create", "app", ...CREATE);
  const app = join(cwd, "app");
  rmSync(join(app, "compose.yaml"));
  writeFileSync(join(app, "README.md"), "# changed\n");
  writeFileSync(join(app, "notes.txt"), "extra\n");
  mkdirSync(join(app, "app", "admin"));
  writeFileSync(join(app, "app", "admin", "page.tsx"), "export default function Page() {}\n");
  const before = listTree(app);

  const result = stamp(cwd, "verify", "app", "--json");
  const output = parseOutput<VerifyOutput>(result);
  assert.equal(result.exitCode, EXIT.verificationFailed);
  assert.equal(output.ok, false);
  assert.deepEqual(output.missing, ["compose.yaml"]);
  assert.deepEqual(output.changed, ["README.md"]);
  assert.deepEqual(output.extra, ["app/admin/page.tsx", "notes.txt"]);
  assert.deepEqual(listTree(app), before);
});

test("verify refuses a folder Stamp did not create, and a record from another version", (t) => {
  const cwd = tempDir(t);
  mkdirSync(join(cwd, "plain"));
  assert.equal(stamp(cwd, "verify", "plain").exitCode, EXIT.invalidDestination);
  assert.equal(stamp(cwd, "verify", "absent").exitCode, EXIT.invalidDestination);

  stamp(cwd, "create", "app", ...CREATE);
  const recordPath = join(cwd, "app", "stamp.json");
  const record = readFileSync(recordPath, "utf8").replace('"version": "', '"version": "0.0.0-other-');
  writeFileSync(recordPath, record);
  const result = stamp(cwd, "verify", "app", "--json");
  assert.equal(result.exitCode, EXIT.verificationFailed);
  assert.match(parseOutput<ErrorOutput>(result).error.message, /generated by Stamp 0\.0\.0-other-/);
});

test("describe maps every answer to a real option value", (t) => {
  const cwd = tempDir(t);
  const output = parseOutput<DescribeOutput>(stamp(cwd, "describe", "--json"));
  const options = new Map(output.options.map((option) => [option.name, option]));

  for (const question of output.questions) {
    assert.ok(question.ask.endsWith("?"), question.id);
    for (const answer of question.answers) {
      for (const [name, value] of Object.entries(answer.set)) {
        const option = options.get(`--${name}`);
        assert.ok(option?.values?.includes(value), `${name}=${value} is in the contract`);
        assert.equal(answer.available, option?.available?.includes(value), `${name}=${value}`);
      }
    }
  }
  assert.ok(output.questions.some((question) => question.answers.some((answer) => "auth" in answer.set)));
  assert.deepEqual(readdirSync(cwd), [], "describe writes nothing");
});

test("no command waits for input when stdin is closed", (t) => {
  const cwd = tempDir(t);
  const invoke = (...argv: string[]) =>
    spawnSync(process.execPath, [CLI_PATH, ...argv], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 20_000,
    });

  assert.equal(invoke("describe", "--json").status, EXIT.ok);
  assert.equal(invoke("create", "app", "--json").status, EXIT.invalidArguments, "missing --auth fails, it does not ask");
  assert.equal(invoke("create", "app", ...CREATE, "--json").status, EXIT.ok);
  assert.equal(invoke("verify", "app", "--json").status, EXIT.ok);
  assert.equal(invoke().status, EXIT.invalidArguments);
});
