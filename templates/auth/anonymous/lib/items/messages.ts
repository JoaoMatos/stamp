import type { Locale } from "@/lib/i18n/config";
import en from "@/messages/en/items.json";
import ptPT from "@/messages/pt-PT/items.json";

export type ItemsMessages = typeof en;

const messages = { en, "pt-PT": ptPT } satisfies Record<Locale, ItemsMessages>;

export function getItemsMessages(locale: Locale): ItemsMessages {
  return messages[locale];
}
