import { resolve } from "node:path";
import { parseArgs } from "./args.ts";
import { describe } from "./describe.ts";
import { EXAMPLE_CREATE, EXIT, StampError } from "./errors.ts";
import { compare, toJson } from "./files.ts";
import { normalizeOptions } from "./options.ts";
import { generateApp, verifyApp } from "./record.ts";
import { VERSION } from "./version.ts";
import { resolveDestination, writeApp } from "./write.ts";

interface Outcome {
  readonly exitCode: number;
  /** The machine-readable result, printed as is with `--json`. */
  readonly json: unknown;
  /** The same result for a person reading a terminal. */
  readonly text: string;
}

const COMMANDS = ["describe", "create", "verify"] as const;

function nextSteps(name: string): string[] {
  return [`cd ${name}`, "pnpm install --frozen-lockfile", "pnpm setup:local", "pnpm check", "pnpm dev"];
}

function runDescribe(argv: readonly string[]): Outcome {
  const args = parseArgs(argv, { values: [], flags: ["json"] });
  if (args.positionals.length > 0) {
    throw new StampError("invalid_arguments", "`stamp describe` takes no arguments.", {
      example: "stamp describe --json",
    });
  }
  const json = describe();
  return { exitCode: EXIT.ok, json, text: toJson(json).trimEnd() };
}

function runCreate(argv: readonly string[], cwd: string): Outcome {
  const args = parseArgs(argv, { values: ["auth", "deploy", "locale"], flags: ["dry-run", "json"] });
  if (args.positionals.length > 1) {
    throw new StampError("invalid_arguments", "`stamp create` takes exactly one name.", {
      example: EXAMPLE_CREATE,
    });
  }

  // Everything is validated before anything is written.
  const options = normalizeOptions({
    name: args.positionals[0],
    auth: args.values["auth"],
    deploy: args.values["deploy"],
    locale: args.values["locale"],
  });
  const destination = resolveDestination(cwd, options.name);
  const app = generateApp(options);
  const dryRun = args.flags.has("dry-run");
  if (!dryRun) writeApp(destination, app.files);

  const next = nextSteps(options.name);
  const paths = [...app.files.keys()].sort(compare);
  const json = {
    ok: true,
    command: "create",
    dryRun,
    generator: app.record.generator,
    options,
    path: destination,
    files: paths.length,
    treeHash: app.record.treeHash,
    next,
    ...(dryRun ? { fileList: paths } : {}),
  };
  const text = [
    dryRun ? `Dry run: nothing was written. Would create ${destination}` : `Created ${destination}`,
    `  auth: ${options.auth}  deploy: ${options.deploy}  locale: ${options.locale}`,
    `  files: ${paths.length}`,
    `  tree: ${app.record.treeHash}`,
    ...(dryRun ? ["", ...paths.map((path) => `  ${path}`)] : []),
    "",
    "Next:",
    ...next.map((step) => `  ${step}`),
  ].join("\n");
  return { exitCode: EXIT.ok, json, text };
}

function runVerify(argv: readonly string[], cwd: string): Outcome {
  const args = parseArgs(argv, { values: [], flags: ["json"] });
  const [folder, ...rest] = args.positionals;
  if (folder === undefined || rest.length > 0) {
    throw new StampError("invalid_arguments", "`stamp verify` takes exactly one folder.", {
      example: "stamp verify my-app --json",
    });
  }
  const path = resolve(cwd, folder);
  const result = verifyApp(path);
  const json = { command: "verify", path, ...result };
  const list = (label: string, paths: readonly string[]): string[] =>
    paths.length === 0 ? [] : [`${label}:`, ...paths.map((item) => `  ${item}`)];
  const text = result.ok
    ? `ok: ${result.checked} files match Stamp ${result.generatorVersion}\n  tree: ${result.treeHash}`
    : [
        `${path} differs from what Stamp ${result.generatorVersion} generates for its recorded options.`,
        ...list("Missing", result.missing),
        ...list("Changed", result.changed),
        ...list("Extra", result.extra),
      ].join("\n");
  return { exitCode: result.ok ? EXIT.ok : EXIT.verificationFailed, json, text };
}

function usage(): string {
  return [
    `stamp ${VERSION}`,
    "",
    "Usage:",
    "  stamp describe [--json]",
    "  stamp create <name> --auth <mode> [--deploy <target>] [--locale <locale>] [--dry-run] [--json]",
    "  stamp verify <folder> [--json]",
    "",
    "Run `stamp describe --json` for the options, their values and the questions to ask the user.",
  ].join("\n");
}

export interface RunResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Run one command. Never reads stdin and never prompts. */
export function run(argv: readonly string[], cwd: string): RunResult {
  const wantsJson = argv.includes("--json");
  try {
    const [command, ...rest] = argv;
    if (command === undefined || command === "--help" || command === "help") {
      return { exitCode: command === undefined ? EXIT.invalidArguments : EXIT.ok, stdout: `${usage()}\n`, stderr: "" };
    }
    if (command === "--version") {
      return { exitCode: EXIT.ok, stdout: `${VERSION}\n`, stderr: "" };
    }
    let outcome: Outcome;
    if (command === "describe") outcome = runDescribe(rest);
    else if (command === "create") outcome = runCreate(rest, cwd);
    else if (command === "verify") outcome = runVerify(rest, cwd);
    else {
      throw new StampError("invalid_arguments", `Unknown command ${JSON.stringify(command)}.`, {
        accepted: COMMANDS,
        example: EXAMPLE_CREATE,
      });
    }
    return {
      exitCode: outcome.exitCode,
      stdout: wantsJson ? toJson(outcome.json) : `${outcome.text}\n`,
      stderr: "",
    };
  } catch (error) {
    if (error instanceof StampError) {
      const body = { ok: false, error: { code: error.code, message: error.message, ...error.details } };
      const text = [
        `Error: ${error.message}`,
        ...(error.details.accepted ? [`Accepted: ${error.details.accepted.join(", ")}`] : []),
        ...(error.details.example ? [`Example: ${error.details.example}`] : []),
      ].join("\n");
      return wantsJson
        ? { exitCode: error.exitCode, stdout: toJson(body), stderr: "" }
        : { exitCode: error.exitCode, stdout: "", stderr: `${text}\n` };
    }
    const message = error instanceof Error ? error.message : String(error);
    const body = { ok: false, error: { code: "internal", message } };
    return wantsJson
      ? { exitCode: EXIT.internal, stdout: toJson(body), stderr: "" }
      : { exitCode: EXIT.internal, stdout: "", stderr: `Internal error: ${message}\n` };
  }
}

function isMain(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.filename === resolve(entry);
}

if (isMain()) {
  const result = run(process.argv.slice(2), process.cwd());
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
}
