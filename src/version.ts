import { readFileSync } from "node:fs";

interface PackageJson {
  version?: unknown;
}

function readVersion(): string {
  const raw: PackageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  if (typeof raw.version !== "string") throw new Error("package.json has no version");
  return raw.version;
}

/** The generator version. Part of every generation record. */
export const VERSION = readVersion();
