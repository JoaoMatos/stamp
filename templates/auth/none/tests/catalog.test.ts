import { expect, test } from "vitest";
import { locales } from "@/lib/i18n/config";
import { seedEntries } from "../scripts/lib/seed-data";

test("every example entry has text in every language", () => {
  for (const entry of seedEntries) {
    expect(Object.keys(entry.text).sort(), entry.slug).toEqual([...locales].sort());
    for (const text of Object.values(entry.text)) {
      expect(text.name.trim(), entry.slug).not.toBe("");
      expect(text.summary.trim(), entry.slug).not.toBe("");
    }
  }
});

test("example entries have unique slugs and positions", () => {
  const slugs = seedEntries.map((entry) => entry.slug);
  const positions = seedEntries.map((entry) => entry.position);
  expect(new Set(slugs).size).toBe(slugs.length);
  expect(new Set(positions).size).toBe(positions.length);
});

test("slugs are safe to use in a URL", () => {
  for (const entry of seedEntries) {
    expect(entry.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  }
});
