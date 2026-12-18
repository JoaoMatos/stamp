import type { Locale } from "@/lib/i18n/config";
import en from "@/messages/en/auth.json";
import ptPT from "@/messages/pt-PT/auth.json";

export type AuthMessages = typeof en;

const messages = { en, "pt-PT": ptPT } satisfies Record<Locale, AuthMessages>;

export function getAuthMessages(locale: Locale): AuthMessages {
  return messages[locale];
}
