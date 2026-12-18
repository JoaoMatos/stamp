import { expect, test } from "./capture";

// The main flow of this app, for `pnpm evidence`: a new visitor opens the
// list, adds an item, finds it again after reloading the page, and switches
// the interface to Portuguese. Each `capture` is one numbered screenshot.

test("a visitor keeps an item in their private list", async ({ page, capture }) => {
  const item = page.getByRole("main").getByRole("listitem").filter({ hasText: "Water the plants" });

  await page.goto("/en");
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await capture("empty-list");

  await page.getByLabel("New item").fill("Water the plants");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(item).toBeVisible();
  await capture("item-added");

  await page.reload();
  await expect(item).toBeVisible();
  await capture("after-reload");

  await page.getByRole("navigation", { name: "Language" }).getByRole("link", { name: "Português" }).click();
  await expect(page).toHaveURL(/\/pt-PT$/);
  await expect(page.getByRole("heading", { level: 1, name: "A sua lista" })).toBeVisible();
  await expect(item).toBeVisible();
  await capture("switched-language");
});
