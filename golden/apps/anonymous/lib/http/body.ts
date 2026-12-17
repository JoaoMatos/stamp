const MAX_BODY_LENGTH = 10_000;

/**
 * The JSON body of a request, or `undefined` when it is missing, too large
 * or not JSON. The result is untrusted: validate it with a Zod schema.
 */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_LENGTH) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
