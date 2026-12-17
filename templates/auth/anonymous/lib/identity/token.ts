import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** A new 256-bit random token, safe to put in a cookie. */
export function createSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** What the database stores instead of the token itself. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Cheap shape check, so garbage cookies never reach the database. */
export function isSessionToken(value: string): boolean {
  return TOKEN_PATTERN.test(value);
}
