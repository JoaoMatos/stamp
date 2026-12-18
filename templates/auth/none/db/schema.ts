import { index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

/**
 * The public catalogue. Each entry has one row per language, with the same
 * `slug` in all of them.
 */
export const entries = pgTable(
  "entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    summary: text("summary").notNull(),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("entries_slug_locale_key").on(table.slug, table.locale),
    index("entries_locale_position_idx").on(table.locale, table.position),
  ],
);
