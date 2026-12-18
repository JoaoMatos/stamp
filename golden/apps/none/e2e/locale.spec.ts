import { expect, test } from "@playwright/test";

// The start page may send the visitor on to another page, in the same language.
const IN_PORTUGUESE = /\/pt-PT(\/|$)/;
const IN_ENGLISH = /\/en(\/|$)/;

test.describe("language", () => {
  test.describe("when the browser asks for Portuguese", () => {
    test.use({ locale: "pt-PT" });

    test("the start page opens in Portuguese", async ({ page }) => {
      await page.goto("/");
      await expect(page).toHaveURL(IN_PORTUGUESE);
      await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    });
  });

  test.describe("when the browser asks for English", () => {
    test.use({ locale: "en-US" });

    test("the start page opens in English", async ({ page }) => {
      await page.goto("/");
      await expect(page).toHaveURL(IN_ENGLISH);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });

    test("the visitor can switch language and the choice is remembered", { tag: "@mobile" }, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("navigation", { name: "Language" }).getByRole("link", { name: "Português" }).click();

      await expect(page).toHaveURL(IN_PORTUGUESE);
      await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
      await expect(page.getByRole("navigation", { name: "Idioma" })).toBeVisible();

      // The choice now wins over the browser's language.
      await page.goto("/");
      await expect(page).toHaveURL(IN_PORTUGUESE);

      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
    });
  });

  test("an unknown page shows the not-found page in the visitor's language", async ({ page }) => {
    const response = await page.goto("/en/does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
