export const locales = ["pt-PT", "en"] as const;

export type Locale = (typeof locales)[number];

/** The language used when a visitor has expressed no preference. */
export const defaultLocale: Locale = "__STAMP_DEFAULT_LOCALE__";

/** Remembers the language a visitor picked in the interface. */
export const LOCALE_COOKIE = "locale";

export function hasLocale(value: string | undefined): value is Locale {
  return locales.some((locale) => locale === value);
}

function matchLanguageTag(tag: string): Locale | undefined {
  const wanted = tag.toLowerCase();
  const exact = locales.find((locale) => locale.toLowerCase() === wanted);
  if (exact) return exact;
  const language = wanted.split("-")[0];
  return locales.find((locale) => locale.toLowerCase().split("-")[0] === language);
}

/**
 * Choose the language for a visitor: the one they picked before, then the
 * first supported language their browser asks for, then the default.
 */
export function pickLocale(savedLocale: string | undefined, acceptLanguage: string | null): Locale {
  if (hasLocale(savedLocale)) return savedLocale;

  const requested = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag = "", ...params] = part.trim().split(";");
      const quality = params.map((param) => param.trim()).find((param) => param.startsWith("q="));
      const weight = quality === undefined ? 1 : Number(quality.slice(2));
      return { tag: tag.trim(), weight: Number.isFinite(weight) ? weight : 0 };
    })
    .filter((entry) => entry.tag !== "" && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  for (const { tag } of requested) {
    const match = matchLanguageTag(tag);
    if (match) return match;
  }
  return defaultLocale;
}

/** The same path in another language: `/en/settings` -> `/pt-PT/settings`. */
export function switchLocalePath(pathname: string, target: Locale): string {
  const [, first, ...rest] = pathname.split("/");
  const remainder = hasLocale(first) ? rest : [first, ...rest].filter((part) => part !== undefined && part !== "");
  return `/${[target, ...remainder].join("/")}`;
}
