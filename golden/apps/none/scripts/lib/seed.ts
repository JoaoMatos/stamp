import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import { entries } from "../../db/schema.ts";
import { seedEntries } from "./seed-data.ts";

/**
 * Write the example content to one database. Safe to repeat: an entry that
 * already exists is updated, never duplicated. Returns the number of rows.
 */
export async function seedCatalog(databaseUrl: string): Promise<number> {
  const rows = seedEntries.flatMap((entry) =>
    Object.entries(entry.text).map(([locale, text]) => ({
      slug: entry.slug,
      locale,
      name: text.name,
      summary: text.summary,
      position: entry.position,
    })),
  );

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await drizzle(client)
      .insert(entries)
      .values(rows)
      .onConflictDoUpdate({
        target: [entries.slug, entries.locale],
        set: {
          name: sql`excluded.name`,
          summary: sql`excluded.summary`,
          position: sql`excluded.position`,
          updatedAt: sql`now()`,
        },
      });
  } finally {
    await client.end();
  }
  return rows.length;
}
