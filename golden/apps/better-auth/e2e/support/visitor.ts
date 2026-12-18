import { type APIRequestContext, type Browser, type BrowserContext, expect, type Page } from "@playwright/test";
import { E2E_BASE_URL } from "./env";

export interface Person {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/** A person no other test knows: every call gives a different email. */
export function newPerson(): Person {
  return {
    name: "Test Person",
    email: `person-${crypto.randomUUID()}@example.com`,
    password: "correct horse battery staple",
  };
}

/**
 * Better Auth limits sign-in and sign-up attempts per client address, which
 * it reads from `X-Forwarded-For`. The tests all run on one machine, so each
 * visitor gets an address of their own, as separate people would have.
 */
function newAddress(): string {
  const [a = 0, b = 0, c = 0] = crypto.getRandomValues(new Uint8Array(3));
  return `10.${a}.${b}.${c}`;
}

/** Give this page's browser an address no other test uses. Call it before signing in or up through the page. */
export async function actAsNewVisitor(page: Page): Promise<void> {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": newAddress() });
}

/** Sign up through the API. The context the request belongs to is signed in afterwards. */
export async function createAccount(request: APIRequestContext, person: Person = newPerson()): Promise<Person> {
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: E2E_BASE_URL, "x-forwarded-for": newAddress() },
    data: person,
  });
  expect(response.status()).toBe(200);
  return person;
}

/** A separate browser, sending the same `Origin` header a real page would. Nobody is signed in. */
export async function newVisitor(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({ extraHTTPHeaders: { origin: E2E_BASE_URL, "x-forwarded-for": newAddress() } });
}

/** A separate browser with a new account, signed in. */
export async function newMember(browser: Browser): Promise<{ context: BrowserContext; person: Person }> {
  const context = await newVisitor(browser);
  const person = await createAccount(context.request);
  return { context, person };
}

/** An account that exists but is signed in nowhere. */
export async function registerPerson(browser: Browser): Promise<Person> {
  const { context, person } = await newMember(browser);
  await context.close();
  return person;
}

/** Open the list as a new person with a new account. */
export async function openList(page: Page, lang: "en" | "pt-PT" = "en"): Promise<void> {
  await createAccount(page.request);
  await page.goto(`/${lang}`);
}
