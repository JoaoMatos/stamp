import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { sessions } from "@/db/schema";
import type { OwnerId } from "./owner";
import { createSessionToken, hashSessionToken, isSessionToken } from "./token";

/**
 * A session lasts 30 days from its last use. `pnpm db:prune` deletes the
 * expired ones together with their items.
 */
const LIFETIME = sql`now() + interval '30 days'`;

/** Renew at most once a day, so reading does not write on every request. */
const RENEW_BEFORE = sql`now() + interval '29 days'`;

/** The owner behind a session token, or `null` when it is unknown or expired. */
export async function findOwner(token: string): Promise<OwnerId | null> {
  if (!isSessionToken(token)) return null;

  const [session] = await db()
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, hashSessionToken(token)), gt(sessions.expiresAt, sql`now()`)))
    .limit(1);
  if (session === undefined) return null;

  await db()
    .update(sessions)
    .set({ expiresAt: LIFETIME })
    .where(and(eq(sessions.id, session.id), lt(sessions.expiresAt, RENEW_BEFORE)));
  return session.id;
}

/** Start a session. The token goes to the browser; only its hash is stored. */
export async function createSession(): Promise<{ ownerId: OwnerId; token: string }> {
  const token = createSessionToken();
  const [session] = await db()
    .insert(sessions)
    .values({ tokenHash: hashSessionToken(token), expiresAt: LIFETIME })
    .returning({ id: sessions.id });
  if (session === undefined) throw new Error("The session was not created");
  return { ownerId: session.id, token };
}
