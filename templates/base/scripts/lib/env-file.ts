import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

export const LOCAL_ENV_FILE = ".env.local";

/** Variables from a dotenv file, or an empty record when it does not exist. */
export function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const parsed = parseEnv(readFileSync(path, "utf8"));
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Append variables to a dotenv file, keeping everything already in it. */
export function appendEnvFile(path: string, header: string, values: Readonly<Record<string, string>>): void {
  const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
  const separator = existing === "" || existing.endsWith("\n") ? "" : "\n";
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  writeFileSync(path, `${existing}${separator}${header}\n${lines.join("\n")}\n`, { mode: 0o600 });
}
