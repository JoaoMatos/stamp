/**
 * Installs, updates or removes the standing instruction that makes coding
 * agents use this copy of Stamp for new web apps.
 *
 * The instruction is `agents/stamp.md` with the absolute path of this
 * checkout and its version filled in. Each agent gets it in the user-level
 * file that agent reads in every project (see `agents/README.md` for the
 * sources). In a file that may hold other content, the installer owns only
 * the block between its markers and leaves everything else as it was.
 *
 * Usage: node scripts/install-agents.ts [--agent claude|codex|antigravity]...
 *          [--uninstall] [--dry-run] [--home <dir>]
 *
 * Exit codes: 0 done (or nothing to do), 1 internal failure, 2 invalid
 * arguments, 3 refused because it could not be done safely. When anything is
 * refused, nothing is written for any agent.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const AGENTS = ["claude", "codex", "antigravity"] as const;
export type Agent = (typeof AGENTS)[number];

export const EXIT = { ok: 0, internal: 1, invalidArguments: 2, refused: 3 } as const;

export const BEGIN_PREFIX = "<!-- BEGIN stamp-instructions";
export const END_MARKER = "<!-- END stamp-instructions -->";
const BEGIN_PATTERN = /^<!-- BEGIN stamp-instructions(?: version=(\S+))? -->$/;

const STAMP_ROOT = fileURLToPath(new URL("../", import.meta.url));
const TEMPLATE_PATH = join(STAMP_ROOT, "agents", "stamp.md");

export interface RunResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

class Refusal extends Error {
  readonly exitCode: number;
  constructor(message: string, exitCode: number = EXIT.refused) {
    super(message);
    this.exitCode = exitCode;
  }
}

interface Args {
  readonly agents: readonly Agent[];
  readonly explicitAgents: boolean;
  readonly uninstall: boolean;
  readonly dryRun: boolean;
  readonly home: string | undefined;
}

const USAGE = [
  "Usage: node scripts/install-agents.ts [--agent claude|codex|antigravity]... [--uninstall] [--dry-run] [--home <dir>]",
  "",
  "  --agent      Only this agent. Repeat for more. Default: every agent whose configuration folder exists.",
  "  --uninstall  Remove Stamp's instruction block. Other content is left as it is.",
  "  --dry-run    Print what would change. Write nothing.",
  "  --home       Use this folder as the home folder, instead of the real one. Environment overrides are ignored.",
].join("\n");

function isAgent(value: string): value is Agent {
  return (AGENTS as readonly string[]).includes(value);
}

function parseArgs(argv: readonly string[]): Args {
  const agents: Agent[] = [];
  let uninstall = false;
  let dryRun = false;
  let home: string | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--uninstall") uninstall = true;
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--agent" || arg === "--home") {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Refusal(`${arg} needs a value.`, EXIT.invalidArguments);
      }
      index += 1;
      if (arg === "--home") {
        if (home !== undefined) throw new Refusal("--home was given twice.", EXIT.invalidArguments);
        home = value;
      } else {
        if (!isAgent(value)) {
          throw new Refusal(`Unknown agent ${JSON.stringify(value)}. Accepted: ${AGENTS.join(", ")}.`, EXIT.invalidArguments);
        }
        if (!agents.includes(value)) agents.push(value);
      }
    } else {
      throw new Refusal(`Unknown argument ${JSON.stringify(arg)}.`, EXIT.invalidArguments);
    }
  }
  return {
    agents: agents.length > 0 ? agents : [...AGENTS],
    explicitAgents: agents.length > 0,
    uninstall,
    dryRun,
    home,
  };
}

interface Target {
  readonly agent: Agent;
  readonly label: string;
  /** The agent's configuration folder. If it is missing, the agent is taken as not installed. */
  readonly configDir: string;
  /** The file holding the instruction block. */
  readonly file: string;
  /** A file that, when present and not empty, makes the agent ignore `file`. */
  readonly shadowedBy?: string;
}

function targets(args: Args, env: NodeJS.ProcessEnv): Target[] {
  // With --home, environment overrides are ignored so a test never reaches real configuration.
  const home = args.home === undefined ? homedir() : resolve(args.home);
  const fromEnv = (name: string): string | undefined => {
    const value = args.home === undefined ? env[name] : undefined;
    return value === undefined || value === "" ? undefined : resolve(value);
  };
  const claudeDir = fromEnv("CLAUDE_CONFIG_DIR") ?? join(home, ".claude");
  const codexDir = fromEnv("CODEX_HOME") ?? join(home, ".codex");
  const geminiDir = join(home, ".gemini");
  const all: Record<Agent, Target> = {
    // User-level rules: every file in this folder is loaded in every project.
    claude: { agent: "claude", label: "Claude Code", configDir: claudeDir, file: join(claudeDir, "rules", "stamp.md") },
    // Global instructions. A non-empty AGENTS.override.md replaces AGENTS.md entirely.
    codex: {
      agent: "codex",
      label: "Codex",
      configDir: codexDir,
      file: join(codexDir, "AGENTS.md"),
      shadowedBy: join(codexDir, "AGENTS.override.md"),
    },
    // Standalone global rule, always active. Gemini CLI reads GEMINI.md, not this file.
    antigravity: { agent: "antigravity", label: "Antigravity", configDir: geminiDir, file: join(geminiDir, "AGENTS.md") },
  };
  return args.agents.map((agent) => all[agent]);
}

/** The instruction with this checkout's path and version filled in. */
export function renderInstruction(stampRoot: string, version: string): string {
  const template = readFileSync(TEMPLATE_PATH, "utf8").replaceAll("\r\n", "\n");
  const forward = (path: string): string => (process.platform === "win32" ? path.replaceAll("\\", "/") : path);
  const dir = forward(stampRoot.replace(/[\\/]+$/, ""));
  return template
    .replaceAll("{{STAMP_VERSION}}", version)
    .replaceAll("{{STAMP_DIR}}", dir)
    .replaceAll("{{STAMP_CLI}}", `${dir}/src/cli.ts`)
    .trimEnd();
}

export function renderBlock(stampRoot: string, version: string): string {
  return [
    `${BEGIN_PREFIX} version=${version} -->`,
    "<!-- Written by Stamp's scripts/install-agents.ts. Run it again to update this block, or with --uninstall to remove it. -->",
    "",
    renderInstruction(stampRoot, version),
    "",
    END_MARKER,
  ].join("\n");
}

function readVersion(stampRoot: string): string {
  const raw: unknown = JSON.parse(readFileSync(join(stampRoot, "package.json"), "utf8"));
  if (typeof raw !== "object" || raw === null || !("name" in raw) || raw.name !== "stamp") {
    throw new Refusal(`${stampRoot} is not a Stamp checkout: its package.json is not Stamp's.`);
  }
  if (!("version" in raw) || typeof raw.version !== "string" || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(raw.version)) {
    throw new Refusal("package.json has no valid version.");
  }
  return raw.version;
}

function checkCheckout(stampRoot: string): void {
  if (!existsSync(join(stampRoot, "src", "cli.ts"))) {
    throw new Refusal(`${stampRoot} is not a complete Stamp checkout: src/cli.ts is missing.`);
  }
  // The path goes into a double-quoted shell command an agent will run.
  const unsafe = process.platform === "win32" ? /["`$\r\n%]/ : /["`$\\\r\n]/;
  if (unsafe.test(stampRoot)) {
    throw new Refusal(
      `The path of this checkout (${stampRoot}) contains a character that cannot be put safely in a shell command. Move the checkout to a plain path and run the installer from there.`,
    );
  }
}

/** A note, not a refusal: a local checkout is allowed, but it is not pinned. */
function pinNote(stampRoot: string, version: string): string | undefined {
  if (!existsSync(join(stampRoot, ".git"))) return undefined;
  const tag = spawnSync("git", ["describe", "--tags", "--exact-match", "HEAD"], { cwd: stampRoot, encoding: "utf8" });
  const dirty = spawnSync("git", ["status", "--porcelain"], { cwd: stampRoot, encoding: "utf8" });
  if (tag.status === 0 && tag.stdout.trim() === `v${version}` && dirty.status === 0 && dirty.stdout.trim() === "") {
    return undefined;
  }
  return `Note: this checkout is not a clean checkout of tag v${version}. Agents will use whatever this folder contains, and it changes if you edit or pull it.`;
}

interface Block {
  readonly start: number;
  readonly end: number;
  readonly version: string | undefined;
}

function findBlock(content: string, file: string): Block | undefined {
  const lines = content.split("\n");
  const begins: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  const offsets: number[] = [];
  for (const [index, line] of lines.entries()) {
    offsets.push(offset);
    offset += line.length + 1;
    const bare = line.replace(/\r$/, "");
    if (bare.startsWith(BEGIN_PREFIX)) begins.push(index);
    if (bare === END_MARKER) ends.push(index);
  }
  if (begins.length === 0 && ends.length === 0) return undefined;
  const [begin] = begins;
  const [end] = ends;
  const match = begin === undefined ? null : BEGIN_PATTERN.exec((lines[begin] ?? "").replace(/\r$/, ""));
  if (begins.length !== 1 || ends.length !== 1 || begin === undefined || end === undefined || end < begin || match === null) {
    throw new Refusal(
      `${file} has Stamp's markers, but not as one well-formed block (${begins.length} begin, ${ends.length} end). Fix or remove them by hand, then run the installer again.`,
    );
  }
  // The block ends after the END marker, before that line's line break (and before a `\r`).
  return { start: offsets[begin] ?? 0, end: (offsets[end] ?? 0) + END_MARKER.length, version: match[1] };
}

type Action = "install" | "update" | "unchanged" | "remove" | "absent";

interface Plan {
  readonly target: Target;
  readonly action: Action;
  readonly previousVersion: string | undefined;
  /** The new content, or undefined when the file should be deleted. */
  readonly content: string | undefined;
}

function readTarget(target: Target): string | undefined {
  let stat;
  try {
    stat = lstatSync(target.file);
  } catch {
    return undefined;
  }
  if (stat.isSymbolicLink()) {
    throw new Refusal(
      `${target.file} is a symbolic link. The installer does not write through links; add the block by hand (see agents/README.md) or replace the link with a file.`,
    );
  }
  if (!stat.isFile()) throw new Refusal(`${target.file} exists and is not a regular file.`);
  return readFileSync(target.file, "utf8");
}

function planInstall(target: Target, block: string): Plan {
  if (target.shadowedBy !== undefined && existsSync(target.shadowedBy) && readFileSync(target.shadowedBy, "utf8").trim() !== "") {
    throw new Refusal(
      `${target.shadowedBy} exists and is not empty, so ${target.label} ignores ${target.file}. Move its content into ${target.file} or remove it, then run the installer again.`,
    );
  }
  const current = readTarget(target);
  if (current === undefined) return { target, action: "install", previousVersion: undefined, content: `${block}\n` };
  const eol = current.includes("\r\n") ? "\r\n" : "\n";
  const ownBlock = eol === "\n" ? block : block.replaceAll("\n", eol);
  const found = findBlock(current, target.file);
  let content: string;
  if (found === undefined) {
    const base = current === "" || current.endsWith("\n") ? current : `${current}${eol}`;
    content = base.trim() === "" ? `${ownBlock}${eol}` : `${base}${eol}${ownBlock}${eol}`;
  } else {
    content = `${current.slice(0, found.start)}${ownBlock}${current.slice(found.end)}`;
  }
  if (content === current) return { target, action: "unchanged", previousVersion: found?.version, content };
  return { target, action: found === undefined ? "install" : "update", previousVersion: found?.version, content };
}

function planUninstall(target: Target): Plan {
  const current = readTarget(target);
  const found = current === undefined ? undefined : findBlock(current, target.file);
  if (current === undefined || found === undefined) {
    return { target, action: "absent", previousVersion: undefined, content: current };
  }
  let before = current.slice(0, found.start);
  let after = current.slice(found.end);
  // Take the line break after the block, and the blank line the installer put before it.
  after = after.replace(/^\r?\n/, "");
  if (after === "") before = before.replace(/(\r?\n)\r?\n$/, "$1");
  else if ((before === "" || /\n\r?\n$/.test(before)) && /^\r?\n/.test(after)) after = after.replace(/^\r?\n/, "");
  const content = `${before}${after}`;
  return { target, action: "remove", previousVersion: found.version, content: content === "" ? undefined : content };
}

function apply(plan: Plan): void {
  const { file } = plan.target;
  if (plan.content === undefined) {
    rmSync(file, { force: true });
    return;
  }
  const mode = existsSync(file) ? statSync(file).mode & 0o777 : undefined;
  mkdirSync(dirname(file), { recursive: true });
  const temporary = `${file}.stamp-${process.pid}.tmp`;
  try {
    writeFileSync(temporary, plan.content, { flag: "wx" });
    if (mode !== undefined) chmodSync(temporary, mode);
    renameSync(temporary, file);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function describePlan(plan: Plan, version: string, dryRun: boolean): string {
  const would = dryRun ? "would " : "";
  const { label, file } = plan.target;
  switch (plan.action) {
    case "install":
      return `${label}: ${dryRun ? "would install" : "installed"} Stamp ${version} in ${file}`;
    case "update":
      return `${label}: ${dryRun ? "would replace" : "replaced"} Stamp ${plan.previousVersion ?? "(unknown version)"} with ${version} in ${file}`;
    case "unchanged":
      return `${label}: already up to date (Stamp ${version}) in ${file}`;
    case "remove":
      return `${label}: ${would}${dryRun ? "remove" : "removed"} Stamp's block from ${file}${plan.content === undefined ? ` (${dryRun ? "would delete" : "deleted"} the file, which held nothing else)` : ""}`;
    case "absent":
      return `${label}: nothing to remove in ${file}`;
  }
}

export function run(argv: readonly string[], env: NodeJS.ProcessEnv = process.env): RunResult {
  if (argv.includes("--help")) return { exitCode: EXIT.ok, stdout: `${USAGE}\n`, stderr: "" };
  try {
    const args = parseArgs(argv);
    if (args.home !== undefined) {
      const home = resolve(args.home);
      if (!existsSync(home) || !statSync(home).isDirectory()) {
        throw new Refusal(`--home ${home} is not an existing folder.`);
      }
    }
    const stampRoot = resolve(STAMP_ROOT);
    checkCheckout(stampRoot);
    const version = readVersion(stampRoot);
    const block = renderBlock(stampRoot, version);

    // Plan every agent first, so a refusal for one writes nothing for any.
    const lines: string[] = [];
    const plans: Plan[] = [];
    for (const target of targets(args, env)) {
      if (!existsSync(target.configDir)) {
        if (args.explicitAgents && !args.uninstall) {
          throw new Refusal(
            `${target.configDir} does not exist, so ${target.label} does not seem to be installed for this user. Start ${target.label} once, then run the installer again.`,
          );
        }
        lines.push(`${target.label}: skipped, ${target.configDir} does not exist`);
        continue;
      }
      plans.push(args.uninstall ? planUninstall(target) : planInstall(target, block));
    }
    if (plans.length === 0 && !args.uninstall) {
      throw new Refusal(`None of the agents' configuration folders exist (${lines.join("; ")}). Nothing was written.`);
    }

    for (const plan of plans) {
      if (!args.dryRun && plan.action !== "unchanged" && plan.action !== "absent") apply(plan);
      lines.push(describePlan(plan, version, args.dryRun));
    }
    if (!args.uninstall) {
      const note = pinNote(stampRoot, version);
      if (note !== undefined) lines.push("", note);
    }
    if (args.dryRun) {
      lines.push("", "Dry run: nothing was written.");
      if (!args.uninstall && plans.some((plan) => plan.action === "install" || plan.action === "update")) {
        lines.push("", "The block that would be written:", "", block);
      }
    }
    return { exitCode: EXIT.ok, stdout: `${lines.join("\n")}\n`, stderr: "" };
  } catch (error) {
    if (error instanceof Refusal) {
      const usage = error.exitCode === EXIT.invalidArguments ? `\n\n${USAGE}` : "";
      return { exitCode: error.exitCode, stdout: "", stderr: `Error: ${error.message}${usage}\n` };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: EXIT.internal, stdout: "", stderr: `Internal error: ${message}\n` };
  }
}

function isMain(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.filename === resolve(entry);
}

if (isMain()) {
  const result = run(process.argv.slice(2));
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
}
