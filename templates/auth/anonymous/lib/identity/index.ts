import { cookies } from "next/headers";
import type { OwnerId } from "./owner";
import { createSession, findOwner } from "./session";

export type { OwnerId } from "./owner";

const SESSION_COOKIE = "session";

/**
 * The cookie outlives the session on purpose: the database decides when a
 * session expires, so the browser never has to be told.
 */
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400;

/**
 * Who is asking, for reads. Returns `null` for a visitor with no session:
 * they own nothing yet, so there is nothing to show. Never creates a
 * session, which keeps crawlers from filling the database.
 */
export async function getOwner(): Promise<OwnerId | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token === undefined ? null : findOwner(token);
}

/**
 * Who is asking, for writes. Starts a session on a visitor's first write.
 * Call it only from a Route Handler: that is where Next.js can set a cookie.
 */
export async function getOrCreateOwner(): Promise<OwnerId> {
  const existing = await getOwner();
  if (existing !== null) return existing;

  const { ownerId, token } = await createSession();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
  return ownerId;
}
