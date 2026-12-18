import { boolean, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { OwnerId } from "@/lib/identity/owner";
import { user } from "./auth-schema";

// The account tables belong to Better Auth. They live in `auth-schema.ts`,
// which its command line tool writes; do not edit that file by hand.
export * from "./auth-schema";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" })
      .$type<OwnerId>(),
    title: text("title").notNull(),
    done: boolean("done").notNull().default(false),
    ...timestamps,
  },
  (table) => [index("items_owner_id_created_at_idx").on(table.ownerId, table.createdAt)],
);
