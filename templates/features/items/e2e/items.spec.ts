import { expect, type Page, test } from "@playwright/test";
import { openList } from "./support/visitor";

async function addItem(page: Page, title: string) {
  await page.getByLabel("New item").fill(title);
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: title })).toBeVisible();
}

test.describe("the private list", () => {
  test("an item survives being completed and the page being reloaded", { tag: "@mobile" }, async ({ page }) => {
    await openList(page);
    await expect(page.getByText("Nothing here yet")).toBeVisible();

    await addItem(page, "Buy bread");
    await expect(page.getByText("1 item left")).toBeVisible();

    const done = page.getByRole("checkbox", { name: "Mark “Buy bread” as done" });
    await done.click();
    await expect(done).toBeChecked();
    await expect(page.getByText("0 items left")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: "Buy bread" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Mark “Buy bread” as done" })).toBeChecked();
  });

  test("someone else starts with an empty list", async ({ page, browser }) => {
    await openList(page);
    await addItem(page, "Only mine");

    const otherBrowser = await browser.newContext();
    const otherPage = await otherBrowser.newPage();
    await openList(otherPage);
    await expect(otherPage.getByText("Nothing here yet")).toBeVisible();
    await expect(otherPage.getByText("Only mine")).toHaveCount(0);
    await otherBrowser.close();
  });

  test("everything works from the keyboard", async ({ page }) => {
    await openList(page);
    await expect(page.getByLabel("New item")).toBeEnabled();
    await page.getByLabel("New item").focus();
    await page.keyboard.type("Water the plants");
    await page.keyboard.press("Enter");
    const item = page.getByRole("main").getByRole("listitem").filter({ hasText: "Water the plants" });
    await expect(item).toBeVisible();

    await page.getByRole("checkbox", { name: "Mark “Water the plants” as done" }).focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("checkbox", { name: "Mark “Water the plants” as done" })).toBeChecked();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Delete “Water the plants”" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(item).toHaveCount(0);
  });

  test("a blank title is refused with a message and nothing is saved", async ({ page }) => {
    await openList(page);
    await page.getByLabel("New item").fill("   ");
    await page.getByRole("button", { name: "Add" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Write a title with 1 to 120 characters." })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Nothing here yet")).toBeVisible();
  });

  test("a title that is too long is refused", async ({ page }) => {
    await openList(page);
    await page.getByLabel("New item").fill("a".repeat(121));
    await page.getByRole("button", { name: "Add" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Write a title with 1 to 120 characters." })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(0);
  });

  test("submitting twice in a row saves the item once", async ({ page }) => {
    await openList(page);
    await page.getByLabel("New item").fill("Just once");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");

    await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: "Just once" })).toHaveCount(1);
    await page.reload();
    await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: "Just once" })).toHaveCount(1);
  });

  test("the list is available in Portuguese", async ({ page }) => {
    await openList(page, "pt-PT");
    await expect(page.getByRole("heading", { name: "A sua lista" })).toBeVisible();
    await page.getByLabel("Novo item").fill("Comprar pão");
    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(page.getByText("1 item por fazer")).toBeVisible();
  });
});
