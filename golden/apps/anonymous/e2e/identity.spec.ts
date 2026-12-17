import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { type APIRequestContext, type Browser, type BrowserContext, expect, test } from "@playwright/test";
import { z } from "zod";
import { queryTestDatabase } from "./support/db";
import { E2E_BASE_URL, testDatabaseUrl } from "./support/env";

const itemResponse = z.object({ item: z.object({ id: z.string(), title: z.string(), done: z.boolean() }) });
const listResponse = z.object({ items: z.array(z.object({ id: z.string(), title: z.string() })) });

/** A separate browser, sending the same `Origin` header a real page would. */
async function newVisitor(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({ extraHTTPHeaders: { origin: E2E_BASE_URL } });
}

async function createItem(request: APIRequestContext, title: string) {
  const response = await request.post("/api/items", { data: { title } });
  expect(response.status()).toBe(201);
  return itemResponse.parse(await response.json()).item;
}

async function listTitles(request: APIRequestContext): Promise<string[]> {
  const response = await request.get("/api/items");
  expect(response.status()).toBe(200);
  return listResponse.parse(await response.json()).items.map((item) => item.title);
}

async function sessionCookie(visitor: BrowserContext) {
  const cookies = await visitor.cookies();
  return cookies.find((cookie) => cookie.name === "session");
}

test.describe("anonymous sessions", () => {
  test("a visitor cannot read, change or delete another visitor's item, even with its id", async ({ browser }) => {
    const alice = await newVisitor(browser);
    const bob = await newVisitor(browser);
    const item = await createItem(alice.request, "Alice's secret");
    await createItem(bob.request, "Bob's own");

    expect(await listTitles(bob.request)).toEqual(["Bob's own"]);

    const change = await bob.request.patch(`/api/items/${item.id}`, { data: { title: "Taken over" } });
    expect(change.status()).toBe(404);
    const removal = await bob.request.delete(`/api/items/${item.id}`);
    expect(removal.status()).toBe(404);

    expect(await listTitles(alice.request)).toEqual(["Alice's secret"]);
    await alice.close();
    await bob.close();
  });

  test("reading does not start a session", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    expect(await listTitles(visitor.request)).toEqual([]);
    const page = await visitor.newPage();
    await page.goto("/en");
    await expect(page.getByText("Nothing here yet")).toBeVisible();

    expect(await sessionCookie(visitor)).toBeUndefined();
    await visitor.close();
  });

  test("the first write starts a session with a protected cookie", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    await createItem(visitor.request, "First");

    const cookie = await sessionCookie(visitor);
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
    await visitor.close();
  });

  test("an invalid first write does not start a session", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    const response = await visitor.request.post("/api/items", { data: { title: "" } });

    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "invalid_input" } });
    expect(await sessionCookie(visitor)).toBeUndefined();
    await visitor.close();
  });

  test("the owner cannot be chosen by the client", async ({ browser }) => {
    const alice = await newVisitor(browser);
    const bob = await newVisitor(browser);
    await createItem(alice.request, "Alice's");
    const [aliceSession] = await queryTestDatabase("select owner_id from items where title = $1", ["Alice's"]);
    const aliceId = z.object({ owner_id: z.string() }).parse(aliceSession).owner_id;

    const response = await bob.request.post("/api/items", { data: { title: "Planted", ownerId: aliceId } });
    expect(response.status()).toBe(201);

    expect(await listTitles(alice.request)).toEqual(["Alice's"]);
    expect(await listTitles(bob.request)).toEqual(["Planted"]);
    await alice.close();
    await bob.close();
  });

  test("an expired session no longer sees its items, and the next write starts a new one", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    await createItem(visitor.request, "Before expiry");
    const cookie = await sessionCookie(visitor);
    const tokenHash = createHash("sha256").update(cookie?.value ?? "").digest("hex");

    await queryTestDatabase("update sessions set expires_at = now() - interval '1 minute' where token_hash = $1", [
      tokenHash,
    ]);

    expect(await listTitles(visitor.request)).toEqual([]);
    await createItem(visitor.request, "After expiry");
    expect(await listTitles(visitor.request)).toEqual(["After expiry"]);
    await visitor.close();
  });

  test("pruning deletes expired sessions together with their items", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    await createItem(visitor.request, "Soon pruned");
    const cookie = await sessionCookie(visitor);
    const tokenHash = createHash("sha256").update(cookie?.value ?? "").digest("hex");
    await queryTestDatabase("update sessions set expires_at = now() - interval '1 minute' where token_hash = $1", [
      tokenHash,
    ]);

    execFileSync(process.execPath, ["scripts/db-prune.ts"], {
      env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    });

    expect(await queryTestDatabase("select 1 from sessions where token_hash = $1", [tokenHash])).toEqual([]);
    expect(await queryTestDatabase("select 1 from items where title = $1", ["Soon pruned"])).toEqual([]);
    await visitor.close();
  });

  test("two first writes at the same moment both succeed", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    const [first, second] = await Promise.all([
      visitor.request.post("/api/items", { data: { title: "Racing one" } }),
      visitor.request.post("/api/items", { data: { title: "Racing two" } }),
    ]);

    // Each request may have started its own session; the browser keeps one.
    // Neither fails, and the interface avoids the race by sending one write at a time.
    expect(first.status()).toBe(201);
    expect(second.status()).toBe(201);
    expect((await listTitles(visitor.request)).length).toBeGreaterThanOrEqual(1);
    await visitor.close();
  });

  test("a write from another site, or with no origin, is refused", async ({ browser }) => {
    const otherSite = await browser.newContext({ extraHTTPHeaders: { origin: "https://evil.example" } });
    const crossSite = await otherSite.request.post("/api/items", { data: { title: "Forged" } });
    expect(crossSite.status()).toBe(403);
    expect(await crossSite.json()).toEqual({ error: { code: "forbidden_origin" } });
    await otherSite.close();

    const noOrigin = await browser.newContext();
    const anonymous = await noOrigin.request.post("/api/items", { data: { title: "Forged" } });
    expect(anonymous.status()).toBe(403);
    await noOrigin.close();
  });

  test("an id that is missing or malformed is answered like any other unknown item", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    await createItem(visitor.request, "Mine");

    const unknown = await visitor.request.patch("/api/items/00000000-0000-4000-8000-000000000000", {
      data: { done: true },
    });
    expect(unknown.status()).toBe(404);
    const malformed = await visitor.request.delete("/api/items/not-an-id");
    expect(malformed.status()).toBe(404);
    await visitor.close();
  });
});
