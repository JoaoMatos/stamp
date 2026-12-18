/**
 * The steps of `pnpm setup:local` that every app shares: local-only
 * configuration, this project's own PostgreSQL, and migrations.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "pg";
import { appendEnvFile, LOCAL_ENV_FILE, readEnvFile } from "./env-file.ts";
import { applyMigrations } from "./migrate.ts";
import { findFreePort } from "./ports.ts";

const READY_TIMEOUT_MS = 90_000;
const DATABASE_USER = "app";
const DATABASE_NAME = "app";

export function fail(message: string): never {
  console.error(`\nsetup:local stopped: ${message}`);
  process.exit(1);
}

function run(command: string, args: readonly string[]): { ok: boolean; output: string } {
  const result = spawnSync(command, args, { encoding: "utf8" });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim() };
}

function checkDocker(): void {
  if (!run("docker", ["--version"]).ok) {
    fail("Docker is not installed. Install Docker Desktop, or Docker Engine with Colima, and run this again.");
  }
  if (!run("docker", ["compose", "version"]).ok) {
    fail("The Docker Compose plugin is missing. Install it and run this again.");
  }
  if (!run("docker", ["info"]).ok) {
    fail("Docker is installed but not running. Start it and run this again.");
  }
}

async function freePort(preferred: number): Promise<number> {
  return (await findFreePort(preferred)) ?? fail(`No free port found between ${preferred} and ${preferred + 199}.`);
}

function appName(): string {
  const parsed: unknown = JSON.parse(readFileSync("package.json", "utf8"));
  if (typeof parsed === "object" && parsed !== null && "name" in parsed && typeof parsed.name === "string") {
    return parsed.name;
  }
  return fail("package.json has no name.");
}

export interface LocalConfig {
  readonly projectName: string;
  readonly postgresPort: string;
  readonly databaseUrl: string;
  readonly appPort: string;
}

/** Read the local configuration, creating the values that do not exist yet. */
async function ensureLocalConfig(): Promise<LocalConfig> {
  const current = readEnvFile(LOCAL_ENV_FILE);
  const created: Record<string, string> = {};

  // The random suffix keeps two apps with the same name apart: each gets its
  // own containers, volume and credentials.
  const projectName = current["COMPOSE_PROJECT_NAME"] ?? `${appName()}-${randomBytes(3).toString("hex")}`;
  if (current["COMPOSE_PROJECT_NAME"] === undefined) created["COMPOSE_PROJECT_NAME"] = projectName;

  const password = current["POSTGRES_PASSWORD"] ?? randomBytes(18).toString("hex");
  if (current["POSTGRES_PASSWORD"] === undefined) created["POSTGRES_PASSWORD"] = password;

  const postgresPort = current["POSTGRES_PORT"] ?? String(await freePort(5432));
  if (current["POSTGRES_PORT"] === undefined) created["POSTGRES_PORT"] = postgresPort;

  const databaseUrl =
    current["DATABASE_URL"] ??
    `postgres://${DATABASE_USER}:${password}@127.0.0.1:${postgresPort}/${DATABASE_NAME}`;
  if (current["DATABASE_URL"] === undefined) created["DATABASE_URL"] = databaseUrl;

  const appPort = current["PORT"] ?? String(await freePort(3000));
  if (current["PORT"] === undefined) created["PORT"] = appPort;

  if (Object.keys(created).length > 0) {
    appendEnvFile(LOCAL_ENV_FILE, "# Created by `pnpm setup:local`. Local only; never commit this file.", created);
    console.log(`Wrote ${Object.keys(created).join(", ")} to ${LOCAL_ENV_FILE}.`);
  }
  return { projectName, postgresPort, databaseUrl, appPort };
}

/**
 * The connection this script manages. Built from the local values, never
 * from the environment, so a DATABASE_URL exported in the shell cannot
 * redirect setup to another database.
 */
function assertOwnDatabase(config: LocalConfig): void {
  const url = new URL(config.databaseUrl);
  if (url.hostname !== "127.0.0.1" || url.port !== config.postgresPort) {
    fail(
      `DATABASE_URL in ${LOCAL_ENV_FILE} does not point at this project's local database ` +
        `(127.0.0.1:${config.postgresPort}). setup:local only manages that one. ` +
        "For any other database, use `pnpm db:migrate`.",
    );
  }
  const ambient = process.env["DATABASE_URL"];
  if (ambient !== undefined && ambient !== config.databaseUrl) {
    console.warn("Note: ignoring the DATABASE_URL set in your shell. setup:local uses the local database only.");
  }
}

function startDatabase(config: LocalConfig): void {
  console.log("Starting PostgreSQL (the first run downloads the image)...");
  const result = run("docker", [
    "compose",
    "--project-name",
    config.projectName,
    "--env-file",
    LOCAL_ENV_FILE,
    "up",
    "--detach",
    "--wait",
  ]);
  if (!result.ok) {
    fail(
      `Docker could not start the database:\n${result.output}\n\n` +
        `If the port is in use, change POSTGRES_PORT and the port in DATABASE_URL in ${LOCAL_ENV_FILE}, then run this again.`,
    );
  }
}

async function waitForDatabase(databaseUrl: string): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  let lastError = "no attempt made";
  while (Date.now() < deadline) {
    const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 3_000 });
    try {
      await client.connect();
      await client.query("select 1");
      await client.end();
      return;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      await client.end().catch(() => undefined);
      await delay(1_000);
    }
  }
  fail(`The database did not accept connections within ${READY_TIMEOUT_MS / 1000} seconds (${lastError}).`);
}

/**
 * Create the local configuration if needed, start this project's PostgreSQL
 * and apply migrations. Keeps existing values, data and containers.
 */
export async function prepareLocalDatabase(): Promise<LocalConfig> {
  checkDocker();
  const config = await ensureLocalConfig();
  assertOwnDatabase(config);
  startDatabase(config);
  await waitForDatabase(config.databaseUrl);

  try {
    await applyMigrations(config.databaseUrl);
  } catch (error) {
    fail(
      `Migrations failed: ${error instanceof Error ? error.message : String(error)}\n` +
        "No data was reset. Fix the migration and run `pnpm setup:local` again.",
    );
  }
  return config;
}

/**
 * Give a secret a random local value, once. The value stays in .env.local,
 * which Git ignores; production gets its own value from the host.
 */
export function ensureLocalSecret(name: string): void {
  if (readEnvFile(LOCAL_ENV_FILE)[name] !== undefined) return;
  appendEnvFile(LOCAL_ENV_FILE, "# Created by `pnpm setup:local`. Local only; never use this value in production.", {
    [name]: randomBytes(32).toString("base64url"),
  });
  console.log(`Wrote ${name} to ${LOCAL_ENV_FILE}.`);
}

export function reportReady(config: LocalConfig): void {
  console.log(`
Ready.
  Database:  127.0.0.1:${config.postgresPort} (Docker project ${config.projectName})
  App:       http://localhost:${config.appPort}

Next: pnpm dev`);
}
