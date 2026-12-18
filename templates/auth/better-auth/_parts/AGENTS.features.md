## Features

People create an account with an email and a password, and each account has a private list. Accounts and sessions are handled by [Better Auth](https://www.better-auth.com).

| Feature | Route | Code | Tests |
|---|---|---|---|
| Sign up, sign in | `/[lang]/sign-up`, `/[lang]/sign-in` | `app/[lang]/sign-up/`, `app/[lang]/sign-in/`, `components/auth-form.tsx`, `lib/auth/` | `e2e/auth.spec.ts`, `tests/auth-rules.test.ts` |
| Sign out | button on the list page | `components/sign-out-button.tsx`, `lib/auth/client.ts` | `e2e/auth.spec.ts`, `e2e/identity.spec.ts` |
| Better Auth endpoints | `/api/auth/*` | `app/api/auth/[...all]/route.ts`, `lib/auth/server.ts` | `e2e/identity.spec.ts` |
| See the list | `GET /[lang]`, `GET /api/items` | `app/[lang]/page.tsx`, `lib/items/repository.ts` | `e2e/items.spec.ts` |
| Add an item | `POST /api/items` | `app/api/items/route.ts`, `lib/items/schema.ts` | `e2e/items.spec.ts`, `tests/items.test.ts` |
| Mark done, delete | `PATCH`, `DELETE /api/items/[id]` | `app/api/items/[id]/route.ts` | `e2e/items.spec.ts` |
| Language switch | `/[lang]/...` | `proxy.ts`, `lib/i18n/`, `components/language-switcher.tsx` | `e2e/locale.spec.ts`, `tests/i18n.test.ts` |
| Health | `GET /api/health`, `GET /api/ready` | `app/api/health/`, `app/api/ready/`, `lib/health.ts` | `e2e/health.spec.ts` |

### Whose data is it

- `getOwner()` and `getAccount()` in `lib/identity` are the only source of an `OwnerId`. It comes from the session, never from the request body or URL. Both check the session in the database on every call.
- A route that needs an account answers `401` when `getOwner()` returns `null`. A page redirects to `/[lang]/sign-in`.
- Every function in `lib/items/repository.ts` takes an `OwnerId` and filters by it. Keep that shape for new data.
- Someone else's item is answered exactly like a missing one: `404`.

### Accounts

- `lib/auth/server.ts` is the Better Auth configuration. `lib/auth/rules.ts` holds the password limits, used by both the form and the server.
- `db/auth-schema.ts` is written by Better Auth's tool; do not edit it by hand. After adding a Better Auth plugin that needs tables, regenerate it with `pnpm dlx auth@1.7.30 generate --config lib/auth/server.ts --output db/auth-schema.ts --yes`, then run `pnpm db:generate`. The tool cannot load files that import `server-only`: remove that line from `lib/auth/server.ts`, `lib/auth/env.ts`, `lib/env.ts` and `db/client.ts` while it runs, and put it back afterwards.
- There is no email delivery, so there is no email verification and no password reset. Add an email service before offering either.
- Better Auth limits sign-in attempts in production, counted in memory per server process. With more than one instance, move the count to the database (`rateLimit.storage`).
