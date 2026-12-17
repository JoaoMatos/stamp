import type { NextRequest } from "next/server";
import { describeError, log } from "./log";
import { isSameOrigin } from "./origin";
import { problem } from "./responses";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function requestIdFrom(headers: Headers): string {
  const incoming = headers.get("x-request-id");
  return incoming !== null && REQUEST_ID_PATTERN.test(incoming) ? incoming : crypto.randomUUID();
}

/**
 * Wrap a Route Handler with what every API route needs: a request id, one
 * structured log line, the same-origin check on writes, and a generic
 * response when the handler throws.
 */
export function route<Context>(
  handler: (request: NextRequest, context: Context) => Promise<Response>,
): (request: NextRequest, context: Context) => Promise<Response> {
  return async (request, context) => {
    const requestId = requestIdFrom(request.headers);
    const startedAt = performance.now();
    const method = request.method;
    const path = request.nextUrl.pathname;

    let response: Response;
    if (WRITE_METHODS.has(method) && !isSameOrigin(request.headers)) {
      response = problem("forbidden_origin", 403);
    } else {
      try {
        response = await handler(request, context);
      } catch (error) {
        log("error", "request failed", { requestId, method, path, ...describeError(error) });
        response = problem("internal", 500);
      }
    }

    response.headers.set("x-request-id", requestId);
    log("info", "request", {
      requestId,
      method,
      path,
      status: response.status,
      durationMs: Math.round(performance.now() - startedAt),
    });
    return response;
  };
}
