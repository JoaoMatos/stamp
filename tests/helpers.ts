import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { run, type RunResult } from "../src/cli.ts";
import { compare } from "../src/files.ts";

export const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
export const CLI_PATH = join(REPO_ROOT, "src", "cli.ts");

/** A fresh empty folder, removed when the test ends. */
export function tempDir(t: { after: (fn: () => void) => void }): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "stamp-test-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function stamp(cwd: string, ...argv: string[]): RunResult {
  return run(argv, cwd);
}

export interface ErrorOutput {
  ok: false;
  error: { code: string; message: string; accepted?: string[]; example?: string };
}

export interface CreateOutput {
  ok: true;
  dryRun: boolean;
  options: { name: string; auth: string; deploy: string; locale: string };
  path: string;
  files: number;
  treeHash: string;
  next: string[];
  fileList?: string[];
}

export interface VerifyOutput {
  ok: boolean;
  treeHash: string;
  missing: string[];
  changed: string[];
  extra: string[];
}

export interface DescribeOutput {
  options: Array<{ name: string; values?: string[]; available?: string[] }>;
  questions: Array<{
    id: string;
    ask: string;
    answers: Array<{ answer: string; set: Record<string, string>; available: boolean }>;
  }>;
}

/** Parse the JSON a command printed. The caller states which shape it expects. */
export function parseOutput<T>(result: RunResult): T {
  return JSON.parse(result.stdout) as T;
}

/** Every file under a folder as relative POSIX paths, sorted. */
export function listTree(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) walk(join(dir, entry.name), path);
      else out.push(path);
    }
  };
  walk(root, "");
  return out.sort(compare);
}

export function readTree(root: string): Map<string, string> {
  return new Map(listTree(root).map((path) => [path, readFileSync(join(root, path), "utf8")]));
}
