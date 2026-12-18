/**
 * Prepare this project to run on this machine: create local-only
 * configuration, start the project's own PostgreSQL, apply migrations and
 * add the example content.
 *
 * Safe to run again: it keeps existing values, data and containers. It never
 * asks a question, and it never touches a database it did not create.
 */
import { prepareLocalDatabase, reportReady } from "./lib/local.ts";
import { seedCatalog } from "./lib/seed.ts";

const local = await prepareLocalDatabase();
const count = await seedCatalog(local.databaseUrl);
console.log(`Seeded ${count} catalogue rows.`);
reportReady(local);
