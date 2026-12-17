/**
 * Delete expired sessions and, with them, the items they own.
 *
 * Nothing runs this automatically. Schedule it wherever you host the app
 * (for example once a day), or run it by hand.
 */
import { Client } from "pg";
import { LOCAL_ENV_FILE, readEnvFile } from "./lib/env-file.ts";

const databaseUrl = process.env["DATABASE_URL"] ?? readEnvFile(LOCAL_ENV_FILE)["DATABASE_URL"];

if (databaseUrl === undefined || databaseUrl === "") {
  console.error("DATABASE_URL is not set. Locally, run `pnpm setup:local` first.");
  process.exit(1);
}

const client = new Client({ connectionString: databaseUrl });
await client.connect();
try {
  const result = await client.query("delete from sessions where expires_at < now()");
  console.log(`Deleted ${result.rowCount ?? 0} expired sessions and their items.`);
} finally {
  await client.end();
}
