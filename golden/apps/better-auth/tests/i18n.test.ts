import { describe, expect, test } from "vitest";
import { defaultLocale, hasLocale, pickLocale, switchLocalePath } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/messages";

describe("pickLocale", () => {
  test("a saved choice wins over the browser's language", () => {
    expect(pickLocale("pt-PT", "en-US,en;q=0.9")).toBe("pt-PT");
  });

  test("an unknown saved value is ignored", () => {
    expect(pickLocale("fr", "en")).toBe("en");
  });

  test("the browser's languages are tried by preference", () => {
    expect(pickLocale(undefined, "fr;q=0.9, pt;q=0.8, en;q=0.7")).toBe("pt-PT");
    expect(pickLocale(undefined, "en-GB,en;q=0.9,pt;q=0.8")).toBe("en");
  });

  test("a regional variant matches the same language", () => {
    expect(pickLocale(undefined, "pt-BR")).toBe("pt-PT");
  });

  test("the default is used when nothing matches", () => {
    expect(pickLocale(undefined, "fr,de;q=0.8")).toBe(defaultLocale);
    expect(pickLocale(undefined, null)).toBe(defaultLocale);
  });
});

describe("switchLocalePath", () => {
  test("replaces the language prefix and keeps the rest", () => {
    expect(switchLocalePath("/en", "pt-PT")).toBe("/pt-PT");
    expect(switchLocalePath("/en/settings/profile", "pt-PT")).toBe("/pt-PT/settings/profile");
  });

  test("adds a prefix to a path without one", () => {
    expect(switchLocalePath("/", "en")).toBe("/en");
    expect(switchLocalePath("/settings", "en")).toBe("/en/settings");
  });
});

test("hasLocale accepts only supported languages", () => {
  expect(hasLocale("en")).toBe(true);
  expect(hasLocale("EN")).toBe(false);
  expect(hasLocale(undefined)).toBe(false);
});

test("formatMessage fills placeholders and leaves unknown ones visible", () => {
  expect(formatMessage("{count} of {total}", { count: 1, total: 3 })).toBe("1 of 3");
  expect(formatMessage("Hello {name}", {})).toBe("Hello {name}");
});
