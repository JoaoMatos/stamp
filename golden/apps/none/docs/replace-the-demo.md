# Replace the demo

The app ships one small demo feature, so that every layer has a working example to copy: a table, a migration, data access, an API route, a page, text in both languages, unit tests, browser tests and the flow of `pnpm evidence`. The next step is to replace it with the feature the user asked for.

Build the new feature next to the demo, then delete the demo, in the order below. The demo files stay in place until the new ones work, so you can copy their patterns, and `pnpm check` keeps passing between steps. Use one name for the new feature everywhere; it is written `<feature>` below (for example `notes`).

## What the demo is

A public, read-only catalogue of trees, in both languages. These files are the demo:

| Part | Files |
|---|---|
| Table | `entries` in `db/schema.ts` |
| Validation and data access | `lib/catalog/schema.ts`, `lib/catalog/repository.ts` |
| API | `app/api/entries/route.ts` |
| Page | `app/[lang]/page.tsx` |
| Text | `messages/en/catalog.json`, `messages/pt-PT/catalog.json`, `lib/catalog/messages.ts` |
| Example content | `scripts/lib/seed-data.ts`, `scripts/lib/seed.ts`, `scripts/db-seed.ts` (`pnpm db:seed`), and the calls to `seedCatalog()` in `scripts/setup-local.ts` and `e2e/support/global-setup.ts` |
| Tests | `tests/catalog.test.ts`, `e2e/catalog.spec.ts` |
| Evidence | `e2e/evidence/flow.ts` |

## What to keep

- **Public and read-only.** Nobody signs in and no route writes. If the feature needs visitors to write, stop and tell the user: without any identity, a write endpoint is open to everyone on the internet, and nobody can have data of their own.
- **Validation at the boundary**: every query parameter is parsed before use, as `hasLocale()` does in `app/api/entries/route.ts`.
- **The error format**: `problem()` and `ProblemCode` in `lib/http/responses.ts`, and `route()` from `lib/http/route.ts` around every handler.
- **The test database setup** in `e2e/support/`: `env.ts`, `test-database.ts`, `db.ts` and `global-setup.ts`.
- Everything else that is not listed above: health checks, the language switch, `lib/http/`, `lib/i18n/`, `components/ui/`, `scripts/lib/`.

## Steps

1. **Schema.** Add the new tables to `db/schema.ts`. Leave `entries` for now.
2. **Migration.** `pnpm db:generate --name add_<feature>`, read the SQL, `pnpm db:migrate`. See [add-a-migration.md](add-a-migration.md).
3. **Validation and data access.** Create `lib/<feature>/schema.ts` (Zod: the shape the page and the API return) and `lib/<feature>/repository.ts`, modelled on `lib/catalog/`.
4. **API route**, if the feature has one: `app/api/<feature>/route.ts`, modelled on `app/api/entries/route.ts`. Then delete `app/api/entries/`.
5. **Page.** Rewrite `app/[lang]/page.tsx` for the new feature, with any new components in `components/`.
6. **Text.** Create `messages/en/<feature>.json`, `messages/pt-PT/<feature>.json` (same keys) and `lib/<feature>/messages.ts`. Delete `messages/en/catalog.json`, `messages/pt-PT/catalog.json` and `lib/catalog/messages.ts`.
7. **Unit tests.** Write `tests/<feature>.test.ts`; delete `tests/catalog.test.ts`.
8. **Browser tests.** Write `e2e/<feature>.spec.ts`, including a test that every write method is refused (`405`) as `e2e/catalog.spec.ts` does; then delete `e2e/catalog.spec.ts`.
9. **Example content.** Either rewrite `scripts/lib/seed-data.ts` and `scripts/lib/seed.ts` for the new tables and keep `pnpm db:seed`, or remove it: delete the three seed files, the `db:seed` script in `package.json`, the seeding in `scripts/setup-local.ts` and `e2e/support/global-setup.ts`, and the "Example content" section of `docs/deploy/README.md`.
10. **Remove the demo table.** Delete `lib/catalog/`, remove `entries` from `db/schema.ts`, run `pnpm db:generate --name drop_entries`, check that the SQL only drops `entries`, and run `pnpm db:migrate`.

## Finish

1. **Evidence.** Rewrite `e2e/evidence/flow.ts` so that `pnpm evidence` walks the main flow of the new feature. Keep one `capture("<step>")` per step that the user would want to see.
2. **Feature map.** Rewrite the "Features" section of `AGENTS.md`: one row per feature with its route, code and tests. Rewrite "What it does" in `README.md`.
3. **The other guides.** The guides in `docs/` use the demo as their example. Point them at the new feature's files.
4. **Check**, and fix anything that fails:

   ```bash
   pnpm check
   pnpm test:e2e
   pnpm evidence
   ```

## No leftovers

Search for what is left of the demo. Run it from the app's folder; it must print nothing:

```bash
grep -rnIE '[Cc]atalog|[Ee]ntr(y|ies)[A-Z]|[a-z]Entr(y|ies)\b|\bEntry\b|"entries"|api/entries|\bentries[.,)]|[Ss]eed' . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next --exclude-dir=drizzle --exclude-dir=test-results --exclude-dir=playwright-report --exclude=pnpm-lock.yaml --exclude=stamp.json --exclude=replace-the-demo.md
```

The migrations in `drizzle/` are left out on purpose: they keep creating and dropping `entries`, because an applied migration is never edited. `stamp.json` is the record of what was generated. If you kept `pnpm db:seed` for your own content, the matches for `seed` in its files and in the "Example content" section of `docs/deploy/README.md` are expected.
