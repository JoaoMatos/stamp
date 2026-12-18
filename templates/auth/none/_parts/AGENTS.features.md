## Features

A public, read-only catalogue. Everyone sees the same content, nobody signs in, and nothing a visitor does writes to the database.

| Feature | Route | Code | Tests |
|---|---|---|---|
| See the catalogue | `GET /[lang]` | `app/[lang]/page.tsx`, `lib/catalog/repository.ts` | `e2e/catalog.spec.ts` |
| Catalogue as JSON | `GET /api/entries?lang=` | `app/api/entries/route.ts` | `e2e/catalog.spec.ts` |
| Example content | `pnpm db:seed` | `scripts/db-seed.ts`, `scripts/lib/seed.ts`, `scripts/lib/seed-data.ts` | `tests/catalog.test.ts`, `e2e/catalog.spec.ts` |
| Language switch | `/[lang]/...` | `proxy.ts`, `lib/i18n/`, `components/language-switcher.tsx` | `e2e/locale.spec.ts`, `tests/i18n.test.ts` |
| Health | `GET /api/health`, `GET /api/ready` | `app/api/health/`, `app/api/ready/`, `lib/health.ts` | `e2e/health.spec.ts` |

### Public and read-only

- This app has no sign-in, no sessions and no cookies of its own, apart from the one that remembers the language.
- No route writes. If you add one that does, decide first who is allowed to call it: without accounts, a public write endpoint is open to everyone.
- `pnpm db:seed` is the only thing that writes content. It updates entries that exist and adds the ones that do not, so it is safe to repeat. `pnpm setup:local` runs it for the local database; nothing runs it in production.
- Each entry has one row per language, with the same `slug`.
