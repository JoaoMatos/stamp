import { expect, test } from "@playwright/test";
import { seedCatalog } from "../scripts/lib/seed.ts";
import { seedEntries } from "../scripts/lib/seed-data.ts";
import { queryTestDatabase } from "./support/db";
import { testDatabaseUrl } from "./support/env";

test.describe("the public catalogue", () => {
  test("shows the example entries in order", { tag: "@mobile" }, async ({ page }) => {
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1, name: "Catalogue" })).toBeVisible();

    const names = page.getByRole("main").getByRole("heading", { level: 2 });
    await expect(names).toHaveText(seedEntries.map((entry) => entry.text.en.name));
    await expect(page.getByText("Its bark is harvested every nine years to make cork.")).toBeVisible();
  });

  test("shows the same entries in Portuguese", async ({ page }) => {
    await page.goto("/pt-PT");
    await expect(page.getByRole("heading", { level: 1, name: "Catálogo" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText(
      seedEntries.map((entry) => entry.text["pt-PT"].name),
    );
  });

  test("needs no cookie and sets none", async ({ page, context }) => {
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 2, name: "Cork oak" })).toBeVisible();
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe("the catalogue API", () => {
  test("lists the entries of one language", async ({ request }) => {
    const response = await request.get("/api/entries?lang=en");
    expect(response.status()).toBe(200);
    const body: unknown = await response.json();
    expect(body).toEqual({
      entries: seedEntries.map((entry) => ({ slug: entry.slug, ...entry.text.en })),
    });
  });

  test("refuses a missing or unknown language", async ({ request }) => {
    expect((await request.get("/api/entries")).status()).toBe(400);
    expect((await request.get("/api/entries?lang=xx")).status()).toBe(400);
  });

  test("refuses every write", async ({ request, baseURL }) => {
    const headers = { origin: baseURL ?? "" };
    for (const method of ["post", "put", "patch", "delete"] as const) {
      const response = await request[method]("/api/entries", { headers, data: { name: "Mine" } });
      expect(response.status(), method).toBe(405);
    }
    const rows = await queryTestDatabase("select count(*)::int as count from entries");
    expect(rows).toEqual([{ count: seedEntries.length * 2 }]);
  });
});

test("seeding again changes nothing", async () => {
  const before = await queryTestDatabase("select id, slug, locale, name from entries order by slug, locale");
  await seedCatalog(testDatabaseUrl());
  const after = await queryTestDatabase("select id, slug, locale, name from entries order by slug, locale");
  expect(after).toEqual(before);
  expect(after).toHaveLength(seedEntries.length * 2);
});
