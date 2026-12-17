import { LOCAL_ENV_FILE, readEnvFile } from "../../scripts/lib/env-file.ts";

export const E2E_PORT = Number(process.env["E2E_PORT"] ?? 3100);
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

const TEST_DATABASE_NAME = "app_test";

/** The database the developer or CI already has: from the environment, then from .env.local. */
export function mainDatabaseUrl(): string {
  const url = process.env["DATABASE_URL"] ?? readEnvFile(LOCAL_ENV_FILE)["DATABASE_URL"];
  if (url === undefined || url === "") {
    throw new Error("DATABASE_URL is not set. Run `pnpm setup:local` before `pnpm test:e2e`.");
  }
  return url;
}

/** A separate database on the same server, used only by the end-to-end tests. */
export function testDatabaseUrl(): string {
  const url = new URL(mainDatabaseUrl());
  url.pathname = `/${TEST_DATABASE_NAME}`;
  return url.toString();
}

export function testDatabaseName(): string {
  return TEST_DATABASE_NAME;
}
