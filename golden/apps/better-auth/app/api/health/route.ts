import { connection } from "next/server";

/** Liveness: the process is up. Never touches the database. */
export async function GET() {
  await connection();
  return Response.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
}
