/**
 * The first thing a person does in each kind of app, as HTTP requests
 * against a running server. Shared by the proof scripts.
 */

async function saveItem(base: string, cookie?: string): Promise<void> {
  const created = await fetch(`${base}/api/items`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, ...(cookie === undefined ? {} : { cookie }) },
    body: JSON.stringify({ title: "First item" }),
  });
  if (created.status !== 201) throw new Error(`Creating an item answered ${created.status}`);
}

/** How many entries the public catalogue API returns. */
export async function catalogueSize(base: string): Promise<number> {
  const response = await fetch(`${base}/api/entries?lang=en`);
  if (response.status !== 200) throw new Error(`The catalogue answered ${response.status}`);
  const body: unknown = await response.json();
  return typeof body === "object" && body !== null && "entries" in body && Array.isArray(body.entries)
    ? body.entries.length
    : 0;
}

/** Runs the first use of an app with this identity mode. Returns what it proved. */
export async function firstUse(auth: string, base: string): Promise<string> {
  if (auth === "none") {
    const count = await catalogueSize(base);
    if (count === 0) throw new Error("The catalogue is empty");
    return "example catalogue shown";
  }
  if (auth === "better-auth") {
    const signUp = await fetch(`${base}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ name: "First Person", email: "first@example.com", password: "a-long-test-password" }),
    });
    if (signUp.status !== 200) throw new Error(`Signing up answered ${signUp.status}`);
    const cookie = signUp.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    await saveItem(base, cookie);
    return "account created and first item saved";
  }
  await saveItem(base);
  return "first item saved";
}

/** Polls a URL until it answers below 500, or fails after the timeout. */
export async function waitFor(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let last = "no answer";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
      last = `status ${response.status}`;
    } catch {
      last = "no answer";
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${url} was not ready within ${timeoutMs / 1000}s (last: ${last})`);
}
