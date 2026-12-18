import en from "@/messages/en/common.json";
import ptPT from "@/messages/pt-PT/common.json";
import type { Locale } from "./config";

export type CommonMessages = typeof en;

// `satisfies` makes a missing or misspelled key in any language a type error.
const common = { en, "pt-PT": ptPT } satisfies Record<Locale, CommonMessages>;

export function getCommonMessages(locale: Locale): CommonMessages {
  return common[locale];
}

/** Replace `{name}` placeholders: `formatMessage("{count} left", { count: 2 })`. */
export function formatMessage(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    const value = values[key];
    return value === undefined ? placeholder : String(value);
  });
}
