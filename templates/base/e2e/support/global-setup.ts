import { Client } from "pg";
import { applyMigrations } from "../../scripts/lib/migrate.ts";
import { mainDatabaseUrl, testDatabaseName, testDatabaseUrl } from "./env";

/** Create the test database if it does not exist yet, then bring it up to date. */
export default async function globalSetup(): Promise<void> {
  const client = new Client({ connectionString: mainDatabaseUrl() });
  await client.connect();
  try {
    const existing = await client.query("select 1 from pg_database where datname = $1", [testDatabaseName()]);
    if (existing.rowCount === 0) {
      // The name is a constant from this repository, never user input.
      await client.query(`create database "${testDatabaseName()}"`);
    }
  } finally {
    await client.end();
  }
  await applyMigrations(testDatabaseUrl());
}
