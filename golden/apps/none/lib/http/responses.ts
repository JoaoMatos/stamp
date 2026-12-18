const NO_STORE = { "cache-control": "no-store" };

/** Error codes the API returns. The interface translates them; see `messages/`. */
export type ProblemCode = "invalid_input" | "unauthorized" | "not_found" | "forbidden_origin" | "internal";

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

export function noContent(): Response {
  return new Response(null, { status: 204, headers: NO_STORE });
}

/** An error response. Carries a code, never internal details. */
export function problem(code: ProblemCode, status: number): Response {
  return Response.json({ error: { code } }, { status, headers: NO_STORE });
}
