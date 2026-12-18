import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import type { OwnerId } from "./owner";

export type { OwnerId } from "./owner";

export interface Account {
  readonly ownerId: OwnerId;
  readonly name: string;
  readonly email: string;
}

function isOwnerId(id: string): id is OwnerId {
  return id.length > 0;
}

/**
 * The account that is signed in, or `null`. Every call checks the session
 * in the database, so signing out takes effect at once, everywhere.
 */
export async function getAccount(): Promise<Account | null> {
  // Read the request first: while Next.js builds a page there is no request,
  // and this line is where the build stops waiting.
  const requestHeaders = await headers();
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (session === null || !isOwnerId(session.user.id)) return null;
  return { ownerId: session.user.id, name: session.user.name, email: session.user.email };
}

/** Who is asking. `null` means nobody is signed in: answer `401`, or send them to sign in. */
export async function getOwner(): Promise<OwnerId | null> {
  const account = await getAccount();
  return account === null ? null : account.ownerId;
}
