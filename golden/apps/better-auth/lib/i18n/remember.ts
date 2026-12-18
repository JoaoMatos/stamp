import { type Locale, LOCALE_COOKIE } from "./config";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/** Browser only: store the language a visitor picked, for their next visit. */
export function rememberLocale(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${ONE_YEAR_IN_SECONDS}; SameSite=Lax`;
}
