import { expect, type Page, test } from "@playwright/test";
import { queryTestDatabase } from "./support/db";
import { actAsNewVisitor, createAccount, newPerson, type Person, registerPerson } from "./support/visitor";

async function fillSignIn(page: Page, person: Pick<Person, "email" | "password">) {
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function fillSignUp(page: Page, person: Person) {
  await page.getByLabel("Name", { exact: true }).fill(person.name);
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(person.password);
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe("accounts", () => {
  test.beforeEach(async ({ page }) => {
    await actAsNewVisitor(page);
  });

  test("a person signs up, adds an item, signs out and finds it after signing in again", { tag: "@mobile" }, async ({ page }) => {
    const person = newPerson();
    const item = page.getByRole("main").getByRole("listitem").filter({ hasText: "Still here" });

    await page.goto("/en");
    await expect(page).toHaveURL(/\/en\/sign-in$/);
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/en\/sign-up$/);
    await fillSignUp(page, person);

    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByText(`Signed in as ${person.email}`)).toBeVisible();
    await page.getByLabel("New item").fill("Still here");
    await page.getByRole("button", { name: "Add" }).click();
    await expect(item).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/en\/sign-in$/);
    await expect(item).toHaveCount(0);

    await fillSignIn(page, person);
    await expect(page).toHaveURL(/\/en$/);
    await expect(item).toBeVisible();
  });

  test("a wrong password is refused with a message and nobody is signed in", async ({ page, browser }) => {
    const person = await registerPerson(browser);
    await page.goto("/en/sign-in");
    await fillSignIn(page, { email: person.email, password: "not the password" });

    await expect(page.getByRole("alert").filter({ hasText: "The email or password is not right." })).toBeVisible();
    expect((await page.request.get("/api/items")).status()).toBe(401);
  });

  test("an unknown email gets the same answer as a wrong password", async ({ page }) => {
    await page.goto("/en/sign-in");
    await fillSignIn(page, newPerson());

    await expect(page.getByRole("alert").filter({ hasText: "The email or password is not right." })).toBeVisible();
  });

  test("an email that already has an account cannot sign up again", async ({ page, browser }) => {
    const person = await registerPerson(browser);
    await page.goto("/en/sign-up");
    await fillSignUp(page, { ...person, password: "another long password" });

    await expect(page.getByRole("alert").filter({ hasText: "There is already an account with this email." })).toBeVisible();
    expect((await page.request.get("/api/items")).status()).toBe(401);
  });

  test("a short password is refused and no account is created", async ({ page }) => {
    const person = { ...newPerson(), password: "short" };
    await page.goto("/en/sign-up");
    await fillSignUp(page, person);

    await expect(page.getByRole("alert").filter({ hasText: "a password of 8 to 128 characters" })).toBeVisible();
    expect(await queryTestDatabase('select 1 from "user" where email = $1', [person.email])).toEqual([]);
  });

  test("someone signed in is sent from the sign-in page to their list", async ({ page }) => {
    const person = await createAccount(page.request);
    await page.goto("/en/sign-in");

    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByText(`Signed in as ${person.email}`)).toBeVisible();
  });

  test("signing in works from the keyboard", async ({ page, browser }) => {
    const person = await registerPerson(browser);
    await page.goto("/en/sign-in");
    await expect(page.getByLabel("Email", { exact: true })).toBeEnabled();

    await page.getByLabel("Email", { exact: true }).focus();
    await page.keyboard.type(person.email);
    await page.keyboard.press("Tab");
    await page.keyboard.type(person.password);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByText(`Signed in as ${person.email}`)).toBeVisible();
  });

  test("accounts are available in Portuguese", async ({ page }) => {
    await page.goto("/pt-PT");
    await expect(page).toHaveURL(/\/pt-PT\/sign-in$/);
    await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();

    await page.getByRole("link", { name: "Criar conta" }).click();
    await expect(page.getByRole("heading", { name: "Criar conta" })).toBeVisible();
    await expect(page.getByLabel("Palavra-passe", { exact: true })).toBeVisible();
  });

  test("too many sign-in attempts in a row are refused for a while", async ({ page, browser }) => {
    const person = await registerPerson(browser);
    await page.goto("/en/sign-in");
    const wrong = { email: person.email, password: "not the password" };

    // Three attempts every ten seconds are allowed; the fourth has to wait.
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await fillSignIn(page, wrong);
      await expect(page.getByRole("alert").filter({ hasText: "The email or password is not right." })).toBeVisible();
      await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
    }
    await fillSignIn(page, person);

    await expect(page.getByRole("alert").filter({ hasText: "Too many attempts." })).toBeVisible();
    expect((await page.request.get("/api/items")).status()).toBe(401);
  });
});
