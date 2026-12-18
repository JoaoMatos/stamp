# Replace the demo

The app ships one small demo feature, so that every layer has a working example to copy: a table, a migration, data access, an API route, a page, text in both languages, unit tests, browser tests and the flow of `pnpm evidence`. The next step is to replace it with the feature the user asked for.

Build the new feature next to the demo, then delete the demo, in the order below. The demo files stay in place until the new ones work, so you can copy their patterns, and `pnpm check` keeps passing between steps. Use one name for the new feature everywhere; it is written `<feature>` below (for example `notes`).

## What the demo is

A private list: each account adds items, marks them as done and deletes them. These files are the demo:

| Part | Files |
|---|---|
| Table | `items` in `db/schema.ts` |
| Validation and data access | `lib/items/schema.ts`, `lib/items/repository.ts` |
| API | `app/api/items/route.ts`, `app/api/items/[id]/route.ts` |
| Page and components | the list in `app/[lang]/page.tsx`, `components/item-list.tsx`, `lib/items/client.ts` |
| Text | `messages/en/items.json`, `messages/pt-PT/items.json`, `lib/items/messages.ts` |
| Tests | `tests/items.test.ts`, `e2e/items.spec.ts`, `openList()` in `e2e/support/visitor.ts` |
| Evidence | `e2e/evidence/flow.ts` |

Two test files are not demo, although they use the list: `e2e/identity.spec.ts` proves that one account can neither see nor change another account's data, and `e2e/auth.spec.ts` tests signing up, in and out. Rewrite their list steps against the new feature and keep every case.

## What to keep

- **Accounts.** `lib/auth/`, `db/auth-schema.ts`, the pages `app/[lang]/sign-in/` and `app/[lang]/sign-up/`, `app/api/auth/[...all]/route.ts`, `components/auth-form.tsx`, `components/sign-out-button.tsx`, `components/signed-in-redirect.tsx`, `messages/en/auth.json`, `messages/pt-PT/auth.json` and `tests/auth-rules.test.ts`.
- **Identity.** `getOwner()` and `getAccount()` in `lib/identity` take the owner from the session, never from the request body or URL. In `app/[lang]/page.tsx`, keep the redirect to sign-in, the "signed in as" line and the sign-out button.
- **Ownership.** A table of the new feature has an `owner_id` column that references `user.id` with `onDelete: "cascade"` and the `OwnerId` type (`.$type<OwnerId>()`), and an index that starts with it. Every function in `lib/<feature>/repository.ts` takes an `OwnerId` and filters by it. Someone else's record is answered exactly like a missing one: `404 not_found`.
- **Validation at the boundary.** A Zod schema for every body and URL parameter, parsed before anything else.
- **The error format**: `problem()` and `ProblemCode` in `lib/http/responses.ts`, and `route()` from `lib/http/route.ts` around every handler.
- **The test database setup** in `e2e/support/`, and the account helpers in `e2e/support/visitor.ts`: `newPerson()`, `createAccount()`, `newVisitor()`, `newMember()`, `registerPerson()` and `actAsNewVisitor()`.
- Everything else that is not listed above: health checks, the language switch, `lib/http/`, `lib/i18n/`, `components/ui/`.

## Steps

1. **Schema.** Add the new tables to `db/schema.ts`, owned as described above. Leave `items` for now, and never edit `db/auth-schema.ts` by hand.
2. **Migration.** `pnpm db:generate --name add_<feature>`, read the SQL, `pnpm db:migrate`. See [add-a-migration.md](add-a-migration.md).
3. **Validation and data access.** Create `lib/<feature>/schema.ts` (Zod: what a client may send, and what the API returns, without the owner) and `lib/<feature>/repository.ts`, modelled on `lib/items/`.
4. **API routes.** Create them under `app/api/<feature>/`, modelled on `app/api/items/route.ts` and `app/api/items/[id]/route.ts`. Then delete `app/api/items/`.
5. **Page and components.** In `app/[lang]/page.tsx`, replace the list with the new feature and keep the account lines around it. Put the new components in `components/` and the browser's calls to the API in `lib/<feature>/client.ts`. Delete `components/item-list.tsx` and `lib/items/client.ts`.
6. **Text.** Create `messages/en/<feature>.json`, `messages/pt-PT/<feature>.json` (same keys, including one message per error code the interface shows) and `lib/<feature>/messages.ts`. Delete `messages/en/items.json`, `messages/pt-PT/items.json` and `lib/items/messages.ts`.
7. **Unit tests.** Write `tests/<feature>.test.ts` for the new schemas; delete `tests/items.test.ts`.
8. **Browser tests.** Write `e2e/<feature>.spec.ts`. Rewrite the list steps of `e2e/identity.spec.ts` and `e2e/auth.spec.ts` against the new feature, keeping every case, and replace `openList()` in `e2e/support/visitor.ts`. Delete `e2e/items.spec.ts`.
9. **Remove the demo table.** Delete `lib/items/`, remove `items` from `db/schema.ts`, run `pnpm db:generate --name drop_items`, check that the SQL only drops `items`, and run `pnpm db:migrate`.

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
grep -rnIE 'ItemList|item-list|openList|New item|`items`|[a-z]Items?\b|[Ii]tems?(Schema|Messages|Error|Result|Id)\b|lib/items|api/items|"items"|\bitems[.,)]' . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next --exclude-dir=drizzle --exclude-dir=test-results --exclude-dir=playwright-report --exclude=pnpm-lock.yaml --exclude=stamp.json --exclude=replace-the-demo.md
```

The migrations in `drizzle/` are left out on purpose: they keep creating and dropping `items`, because an applied migration is never edited. `stamp.json` is the record of what was generated.
