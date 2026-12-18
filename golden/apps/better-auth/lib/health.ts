import { sql } from "drizzle-orm";
import { setTimeout as delay } from "node:timers/promises";
import { db } from "@/db/client";

/** True when the database answers a trivial query within the time limit. */
export async function isDatabaseReady(timeoutMs = 2_000): Promise<boolean> {
  const timer = new AbortController();
  try {
    await Promise.race([
      db().execute(sql`select 1`),
      delay(timeoutMs, undefined, { signal: timer.signal }).then(() => {
        throw new Error("Database check timed out");
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    timer.abort();
  }
}
