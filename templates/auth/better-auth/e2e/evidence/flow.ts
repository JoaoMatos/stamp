import { actAsNewVisitor, newPerson } from "../support/visitor";
import { expect, test } from "./capture";

// The main flow of this app, for `pnpm evidence`: a person creates an
// account, adds an item, signs out, signs in again and finds the item. Each
// `capture` is one numbered screenshot.
//
// The account is a throwaway one with a random `@example.com` address, made
// for this run in the test database. The trace in `evidence/` contains its
// session cookie, which is worthless outside that database.

test("a person signs up, adds an item, signs out and finds it after signing in again", async ({ page, capture }) => {
  const person = newPerson();
  const item = page.getByRole("main").getByRole("listitem").filter({ hasText: "Water the plants" });
  await actAsNewVisitor(page);

  await page.goto("/en/sign-up");
  await page.getByLabel("Name", { exact: true }).fill(person.name);
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(person.password);
  await capture("sign-up");

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByText(`Signed in as ${person.email}`)).toBeVisible();
  await capture("signed-in");

  await page.getByLabel("New item").fill("Water the plants");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(item).toBeVisible();
  await capture("item-added");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en\/sign-in$/);
  await expect(item).toHaveCount(0);
  await capture("signed-out");

  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(person.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(item).toBeVisible();
  await capture("signed-in-again");
});
