import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

let database: Database | undefined;

/**
 * The database connection, opened on first use. Importing this module does
 * not connect, so building the app does not need a database.
 */
export function db(): Database {
  if (database === undefined) {
    const pool = new Pool({
      connectionString: env().DATABASE_URL,
      max: 10,
      connectionTimeoutMillis: 5_000,
    });
    database = drizzle(pool, { schema });
  }
  return database;
}
