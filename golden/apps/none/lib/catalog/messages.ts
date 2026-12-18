import type { Locale } from "@/lib/i18n/config";
import en from "@/messages/en/catalog.json";
import ptPT from "@/messages/pt-PT/catalog.json";

export type CatalogMessages = typeof en;

const messages = { en, "pt-PT": ptPT } satisfies Record<Locale, CatalogMessages>;

export function getCatalogMessages(locale: Locale): CatalogMessages {
  return messages[locale];
}
