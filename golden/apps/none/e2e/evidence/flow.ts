import { expect, test } from "./capture";

// The main flow of this app, for `pnpm evidence`: open the catalogue, then
// switch the interface to Portuguese. Each `capture` is one numbered screenshot.

test("a visitor reads the catalogue and switches language", async ({ page, capture }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1, name: "Catalogue" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("heading", { level: 2 }).first()).toBeVisible();
  await capture("catalogue");

  await page.getByRole("navigation", { name: "Language" }).getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt-PT$/);
  await expect(page.getByRole("heading", { level: 1, name: "Catálogo" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("heading", { level: 2 }).first()).toBeVisible();
  await capture("switched-language");
});
