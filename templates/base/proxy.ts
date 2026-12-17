import { type NextRequest, NextResponse } from "next/server";
import { hasLocale, LOCALE_COOKIE, pickLocale } from "@/lib/i18n/config";

/**
 * Every page lives under a language prefix (`/en/...`, `/pt-PT/...`).
 * A request without one is redirected to the visitor's language.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (hasLocale(pathname.split("/")[1])) return NextResponse.next();

  const locale = pickLocale(request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Pages only: skip the API, Next.js internals and files with an extension.
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
