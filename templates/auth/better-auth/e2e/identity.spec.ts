import { type APIRequestContext, expect, test } from "@playwright/test";
import { z } from "zod";
import { queryTestDatabase } from "./support/db";
import { newMember, newVisitor, registerPerson } from "./support/visitor";

const itemResponse = z.object({ item: z.object({ id: z.string(), title: z.string(), done: z.boolean() }) });
const listResponse = z.object({ items: z.array(z.object({ id: z.string(), title: z.string() })) });

const UNAUTHORIZED = { error: { code: "unauthorized" } };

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

test.describe("accounts and their data", () => {
  test("without a session every item route answers 401 and saves nothing", async ({ browser }) => {
    const visitor = await newVisitor(browser);
    const id = "00000000-0000-4000-8000-000000000000";

    const responses = [
      await visitor.request.get("/api/items"),
      await visitor.request.post("/api/items", { data: { title: "Nobody's" } }),
      await visitor.request.patch(`/api/items/${id}`, { data: { done: true } }),
      await visitor.request.delete(`/api/items/${id}`),
    ];
    for (const response of responses) {
      expect(response.status()).toBe(401);
      expect(await response.json()).toEqual(UNAUTHORIZED);
    }
    expect(await queryTestDatabase("select 1 from items where title = $1", ["Nobody's"])).toEqual([]);
    await visitor.close();
  });

  test("an account cannot read, change or delete another account's item, even with its id", async ({ browser }) => {
    const alice = await newMember(browser);
    const bob = await newMember(browser);
    const item = await createItem(alice.context.request, "Alice's secret");
    await createItem(bob.context.request, "Bob's own");

    expect(await listTitles(bob.context.request)).toEqual(["Bob's own"]);

    const change = await bob.context.request.patch(`/api/items/${item.id}`, { data: { title: "Taken over" } });
    expect(change.status()).toBe(404);
    const removal = await bob.context.request.delete(`/api/items/${item.id}`);
    expect(removal.status()).toBe(404);

    expect(await listTitles(alice.context.request)).toEqual(["Alice's secret"]);
    await alice.context.close();
    await bob.context.close();
  });

  test("the owner cannot be chosen by the client", async ({ browser }) => {
    const alice = await newMember(browser);
    const bob = await newMember(browser);
    await createItem(alice.context.request, "Alice's");
    const [row] = await queryTestDatabase("select owner_id from items where title = $1", ["Alice's"]);
    const aliceId = z.object({ owner_id: z.string() }).parse(row).owner_id;

    const response = await bob.context.request.post("/api/items", { data: { title: "Planted", ownerId: aliceId } });
    expect(response.status()).toBe(201);

    expect(await listTitles(alice.context.request)).toEqual(["Alice's"]);
    expect(await listTitles(bob.context.request)).toEqual(["Planted"]);
    await alice.context.close();
    await bob.context.close();
  });

  test("signing out ends the session on the server, not only in the browser", async ({ browser }) => {
    const member = await newMember(browser);
    await createItem(member.context.request, "Before leaving");
    const cookiesWhileSignedIn = await member.context.cookies();

    const signOut = await member.context.request.post("/api/auth/sign-out");
    expect(signOut.status()).toBe(200);
    expect((await member.context.request.get("/api/items")).status()).toBe(401);

    // Someone who copied the cookie before the sign-out gets nothing either.
    const thief = await newVisitor(browser);
    await thief.addCookies(cookiesWhileSignedIn);
    expect((await thief.request.get("/api/items")).status()).toBe(401);
    await member.context.close();
    await thief.close();
  });

  test("an expired session is refused", async ({ browser }) => {
    const member = await newMember(browser);
    await createItem(member.context.request, "Before expiry");

    await queryTestDatabase(
      `update session set expires_at = now() - interval '2 days'
       where user_id = (select id from "user" where email = $1)`,
      [member.person.email],
    );

    expect((await member.context.request.get("/api/items")).status()).toBe(401);
    await member.context.close();
  });

  test("the session cookie is protected and the password is not stored as typed", async ({ browser }) => {
    const member = await newMember(browser);
    const cookies = await member.context.cookies();
    const session = cookies.find((cookie) => cookie.name.endsWith("session_token"));
    expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });

    const [row] = await queryTestDatabase(
      `select account.password from account join "user" on "user".id = account.user_id where "user".email = $1`,
      [member.person.email],
    );
    const stored = z.object({ password: z.string() }).parse(row).password;
    expect(stored).not.toContain(member.person.password);
    expect(stored.length).toBeGreaterThan(member.person.password.length);
    await member.context.close();
  });

  test("a write from another site, or with no origin, is refused", async ({ browser }) => {
    const person = await registerPerson(browser);

    const otherSite = await browser.newContext({ extraHTTPHeaders: { origin: "https://evil.example" } });
    const forgedSignIn = await otherSite.request.post("/api/auth/sign-in/email", {
      data: { email: person.email, password: person.password },
    });
    expect(forgedSignIn.status()).toBe(403);
    const forgedItem = await otherSite.request.post("/api/items", { data: { title: "Forged" } });
    expect(forgedItem.status()).toBe(403);
    expect(await forgedItem.json()).toEqual({ error: { code: "forbidden_origin" } });
    await otherSite.close();

    const noOrigin = await browser.newContext();
    const anonymous = await noOrigin.request.post("/api/items", { data: { title: "Forged" } });
    expect(anonymous.status()).toBe(403);
    await noOrigin.close();
  });

  test("an id that is missing or malformed is answered like any other unknown item", async ({ browser }) => {
    const member = await newMember(browser);
    await createItem(member.context.request, "Mine");

    const unknown = await member.context.request.patch("/api/items/00000000-0000-4000-8000-000000000000", {
      data: { done: true },
    });
    expect(unknown.status()).toBe(404);
    const malformed = await member.context.request.delete("/api/items/not-an-id");
    expect(malformed.status()).toBe(404);
    await member.context.close();
  });
});
