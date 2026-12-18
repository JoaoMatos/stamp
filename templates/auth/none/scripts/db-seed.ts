/**
 * Write the example content of the catalogue to the database in
 * DATABASE_URL. Safe to repeat.
 *
 * `pnpm setup:local` runs this for the local database. Nothing runs it in
 * production: do that yourself, once, if you want the example content there.
 */
import { LOCAL_ENV_FILE, readEnvFile } from "./lib/env-file.ts";
import { seedCatalog } from "./lib/seed.ts";

const databaseUrl = process.env["DATABASE_URL"] ?? readEnvFile(LOCAL_ENV_FILE)["DATABASE_URL"];

if (databaseUrl === undefined || databaseUrl === "") {
  console.error("DATABASE_URL is not set. Locally, run `pnpm setup:local` first.");
  process.exit(1);
}

const count = await seedCatalog(databaseUrl);
console.log(`Seeded ${count} catalogue rows.`);
