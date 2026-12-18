import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { entries } from "@/db/schema";
import type { Locale } from "@/lib/i18n/config";
import type { Entry } from "./schema";

// The catalogue is public and read-only: this file has no function that
// writes. Its content comes from `pnpm db:seed`.

export async function listEntries(locale: Locale): Promise<Entry[]> {
  return db()
    .select({ slug: entries.slug, name: entries.name, summary: entries.summary })
    .from(entries)
    .where(eq(entries.locale, locale))
    .orderBy(asc(entries.position), asc(entries.slug));
}
