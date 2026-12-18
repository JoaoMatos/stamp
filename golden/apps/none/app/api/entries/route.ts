import { listEntries } from "@/lib/catalog/repository";
import { json, problem } from "@/lib/http/responses";
import { route } from "@/lib/http/route";
import { hasLocale } from "@/lib/i18n/config";

// Read-only on purpose: this file exports no POST, PUT, PATCH or DELETE, so
// Next.js answers those with 405.

export const GET = route(async (request) => {
  const lang = request.nextUrl.searchParams.get("lang");
  if (lang === null || !hasLocale(lang)) return problem("invalid_input", 400);
  return json({ entries: await listEntries(lang) });
});
