import { boolean, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { OwnerId } from "@/lib/identity/owner";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/**
 * One row per browser. The cookie holds a random token; only its hash is
 * stored, so a copy of this table cannot be used to impersonate anyone.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom().$type<OwnerId>(),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("sessions_expires_at_idx").on(table.expiresAt)],
);

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" })
      .$type<OwnerId>(),
    title: text("title").notNull(),
    done: boolean("done").notNull().default(false),
    ...timestamps,
  },
  (table) => [index("items_owner_id_created_at_idx").on(table.ownerId, table.createdAt)],
);
