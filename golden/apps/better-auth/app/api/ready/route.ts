import { connection } from "next/server";
import { isDatabaseReady } from "@/lib/health";

/** Readiness: the app can serve requests, which needs the database. */
export async function GET() {
  await connection();
  const ready = await isDatabaseReady();
  return Response.json(
    { status: ready ? "ready" : "unavailable" },
    { status: ready ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
