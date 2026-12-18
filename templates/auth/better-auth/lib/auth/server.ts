import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { authEnv } from "./env";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./rules";

/**
 * Without BETTER_AUTH_URL the app only answers sign-in requests sent to
 * this machine. That is what local development and the tests need, and it
 * means a deploy that forgot the variable refuses to sign anyone in, rather
 * than trusting whatever address a request claims to be for.
 */
const LOCAL_HOSTS = ["localhost:*", "127.0.0.1:*"];

function createAuth() {
  const { BETTER_AUTH_SECRET, BETTER_AUTH_URL } = authEnv();
  if (BETTER_AUTH_URL === undefined && process.env.NODE_ENV === "production") {
    console.warn("BETTER_AUTH_URL is not set: sign-in only answers requests sent to localhost.");
  }
  return betterAuth({
    secret: BETTER_AUTH_SECRET,
    baseURL: BETTER_AUTH_URL ?? { allowedHosts: LOCAL_HOSTS },
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
    },
  });
}

type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/**
 * Better Auth, created on first use. Importing this module reads no
 * variable and opens no connection, so building the app needs neither.
 */
export function auth(): Auth {
  instance ??= createAuth();
  return instance;
}
