/**
 * True when a request comes from this app's own pages. Browsers send the
 * `Origin` header on every write, so a write from another site, or with no
 * origin at all, is refused. This is the app's protection against
 * cross-site request forgery.
 */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (origin === null || host === null) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
