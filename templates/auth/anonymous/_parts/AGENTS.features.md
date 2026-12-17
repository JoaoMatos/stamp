## Features

Each visitor gets a private list without creating an account. A session starts on their first write and is tied to a cookie.

| Feature | Route | Code | Tests |
|---|---|---|---|
| See the list | `GET /[lang]`, `GET /api/items` | `app/[lang]/page.tsx`, `lib/items/repository.ts` | `e2e/items.spec.ts` |
| Add an item | `POST /api/items` | `app/api/items/route.ts`, `lib/items/schema.ts` | `e2e/items.spec.ts`, `tests/items.test.ts` |
| Mark done, delete | `PATCH`, `DELETE /api/items/[id]` | `app/api/items/[id]/route.ts` | `e2e/items.spec.ts` |
| Anonymous session | cookie `session` | `lib/identity/` | `e2e/identity.spec.ts`, `tests/token.test.ts` |
| Language switch | `/[lang]/...` | `proxy.ts`, `lib/i18n/`, `components/language-switcher.tsx` | `e2e/locale.spec.ts`, `tests/i18n.test.ts` |
| Health | `GET /api/health`, `GET /api/ready` | `app/api/health/`, `app/api/ready/`, `lib/health.ts` | `e2e/health.spec.ts` |

### Whose data is it

- `getOwner()` and `getOrCreateOwner()` in `lib/identity` are the only source of an `OwnerId`. It comes from the session cookie, never from the request body or URL.
- Every function in `lib/items/repository.ts` takes an `OwnerId` and filters by it. Keep that shape for new data.
- Someone else's item is answered exactly like a missing one: `404`.
- `pnpm db:prune` deletes expired sessions and their items. Nothing schedules it for you.
