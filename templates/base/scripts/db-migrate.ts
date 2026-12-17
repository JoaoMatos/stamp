/**
 * Apply pending migrations to the database in DATABASE_URL.
 *
 * This is the command a deploy runs before starting the new version. It
 * needs only runtime dependencies and the `drizzle/` folder.
 */
import { LOCAL_ENV_FILE, readEnvFile } from "./lib/env-file.ts";
import { applyMigrations } from "./lib/migrate.ts";

const databaseUrl = process.env["DATABASE_URL"] ?? readEnvFile(LOCAL_ENV_FILE)["DATABASE_URL"];

if (databaseUrl === undefined || databaseUrl === "") {
  console.error("DATABASE_URL is not set. Locally, run `pnpm setup:local` first.");
  process.exit(1);
}

try {
  await applyMigrations(databaseUrl);
  console.log("Migrations applied.");
} catch (error) {
  console.error(`Migration failed: ${error instanceof Error ? error.message : String(error)}`);
  console.error("Nothing was reset. Fix the cause and run `pnpm db:migrate` again.");
  process.exit(1);
}
