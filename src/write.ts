import { randomBytes } from "node:crypto";
import { lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { StampError } from "./errors.ts";
import type { FileMap } from "./files.ts";

function exists(path: string): boolean {
  try {
    // lstat, not stat: a symlink counts as existing even when it points nowhere.
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

/** The folder `create` would write. Throws when it cannot be used. */
export function resolveDestination(cwd: string, name: string): string {
  const destination = join(cwd, name);
  if (exists(destination)) {
    throw new StampError(
      "invalid_destination",
      `${destination} already exists. Stamp only creates new folders and never writes into an existing one. ` +
        "Choose another name or another working directory.",
    );
  }
  return destination;
}

/**
 * Write the app next to its destination under a temporary name, then move
 * it into place. A failure leaves the destination untouched and removes the
 * partial output.
 */
export function writeApp(destination: string, files: FileMap): void {
  const parent = dirname(destination);
  // The suffix only names the temporary folder; it never reaches the output.
  const staging = join(parent, `.stamp-${randomBytes(6).toString("hex")}.tmp`);
  try {
    mkdirSync(staging);
    for (const [path, content] of files) {
      const target = join(staging, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content, { encoding: "utf8", flag: "wx", mode: 0o644 });
    }
    if (exists(destination)) {
      throw new StampError("invalid_destination", `${destination} appeared while the app was being generated.`);
    }
    renameSync(staging, destination);
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}
