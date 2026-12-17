import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { locales } from "@/lib/i18n/config";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keyPaths(child, prefix === "" ? key : `${prefix}.${key}`));
}

function messageKeys(locale: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const file of readdirSync(`messages/${locale}`).sort()) {
    const parsed: unknown = JSON.parse(readFileSync(`messages/${locale}/${file}`, "utf8"));
    out[file] = keyPaths(parsed).sort();
  }
  return out;
}

test("every language has the same message files and keys", () => {
  const [reference, ...others] = locales;
  for (const locale of others) {
    expect(messageKeys(locale), `messages/${locale}`).toEqual(messageKeys(reference));
  }
});
