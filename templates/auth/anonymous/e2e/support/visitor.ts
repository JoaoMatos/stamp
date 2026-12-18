import type { Page } from "@playwright/test";

/** Open the list as this browser's visitor. Nobody signs in: a new browser is a new visitor. */
export async function openList(page: Page, lang: "en" | "pt-PT" = "en"): Promise<void> {
  await page.goto(`/${lang}`);
}
