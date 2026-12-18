import { createAuthClient } from "better-auth/react";
import type { SignInInput, SignUpInput } from "./rules";

const client = createAuthClient();

/** Why a request failed, as a key of the `errors` messages. */
export type AuthError = "invalid_credentials" | "email_taken" | "invalid_input" | "too_many_attempts" | "unexpected";

export type AuthResult = { ok: true } | { ok: false; error: AuthError };

interface ClientError {
  readonly code?: string | undefined;
  readonly status: number;
}

const INVALID_INPUT_CODES = new Set(["INVALID_EMAIL", "PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG"]);

function errorFrom(error: ClientError): AuthError {
  if (error.status === 429) return "too_many_attempts";
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "invalid_credentials";
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) return "email_taken";
  if (error.code !== undefined && INVALID_INPUT_CODES.has(error.code)) return "invalid_input";
  return "unexpected";
}

async function attempt(request: () => Promise<{ error: ClientError | null }>): Promise<AuthResult> {
  try {
    const { error } = await request();
    return error === null ? { ok: true } : { ok: false, error: errorFrom(error) };
  } catch {
    return { ok: false, error: "unexpected" };
  }
}

export function signIn(input: SignInInput): Promise<AuthResult> {
  return attempt(() => client.signIn.email(input));
}

export function signUp(input: SignUpInput): Promise<AuthResult> {
  return attempt(() => client.signUp.email(input));
}

export function signOut(): Promise<AuthResult> {
  return attempt(() => client.signOut());
}
