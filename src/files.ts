import { createHash } from "node:crypto";

/** Relative POSIX path -> UTF-8 file content. */
export type FileMap = Map<string, string>;

/** Written by the generator after everything else; never produced by a template. */
export const RECORD_FILE = "stamp.json";

export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * Ordering by UTF-16 code unit. Deliberately not `localeCompare`, whose
 * result depends on the machine's locale and ICU version.
 */
export function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Add a file to the map, enforcing the invariants that keep output
 * byte-identical: unique relative POSIX paths, LF line endings, and a single
 * trailing newline. Two producers writing the same path is an error rather
 * than a silent last-one-wins override.
 */
export function addFile(files: FileMap, path: string, content: string): void {
  if (
    path === "" ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.split("/").some((part) => part === "" || part === "." || part === "..")
  ) {
    throw new Error(`Invalid generated path: ${JSON.stringify(path)}`);
  }
  if (path === RECORD_FILE) {
    throw new Error(`Templates may not write the reserved file ${path}`);
  }
  if (files.has(path)) {
    throw new Error(`Two producers wrote the same file: ${path}`);
  }
  if (content.includes("\r")) {
    throw new Error(`Generated file contains a carriage return: ${path}`);
  }
  if (!content.endsWith("\n") || content.endsWith("\n\n")) {
    throw new Error(`Generated file must end with exactly one newline: ${path}`);
  }
  files.set(path, content);
}

export function sortFiles(files: FileMap): FileMap {
  return new Map([...files].sort(([a], [b]) => compare(a, b)));
}

/** Path -> sha256, with keys in sorted order. */
export function hashFiles(files: FileMap): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, content] of sortFiles(files)) out[path] = sha256(content);
  return out;
}

/** One hash for a whole tree: sha256 over `path NUL hash LF` in path order. */
export function treeHash(hashes: Readonly<Record<string, string>>): string {
  const lines = Object.keys(hashes)
    .sort(compare)
    .map((path) => `${path}\0${hashes[path]}\n`);
  return `sha256-${sha256(lines.join(""))}`;
}

/** JSON as written to disk: 2-space indent, trailing newline. */
export function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Copy of a record with its keys in sorted order. */
export function sortKeys<T>(record: Readonly<Record<string, T>>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of Object.keys(record).sort(compare)) {
    const value = record[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}
