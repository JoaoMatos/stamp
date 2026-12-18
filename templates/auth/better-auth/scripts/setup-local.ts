/**
 * Prepare this project to run on this machine: create local-only
 * configuration and a local sign-in secret, start the project's own
 * PostgreSQL and apply migrations.
 *
 * Safe to run again: it keeps existing values, data and containers. It never
 * asks a question, and it never touches a database it did not create.
 */
import { ensureLocalSecret, prepareLocalDatabase, reportReady } from "./lib/local.ts";

const local = await prepareLocalDatabase();
ensureLocalSecret("BETTER_AUTH_SECRET");
reportReady(local);
