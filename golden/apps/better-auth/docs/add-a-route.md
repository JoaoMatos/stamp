# Add a page or an API route

`<name>` and `<feature>` below are placeholders: use the name of your page or feature.

## A page

Every page lives under `app/[lang]/`, so it has a language prefix: `app/[lang]/<name>/page.tsx` answers `/en/<name>` and `/pt-PT/<name>`. `proxy.ts` sends a request without a prefix to the visitor's language.

1. Create `app/[lang]/<name>/page.tsx`, starting from `app/[lang]/page.tsx`: read `lang` from `params` and call `notFound()` when `hasLocale(lang)` is false.
2. Put the text in `messages/en/<feature>.json` and `messages/pt-PT/<feature>.json`, with the same keys, and load it through `lib/<feature>/messages.ts`, a copy of the demo's loader with the new file names. A key missing from one language fails `pnpm typecheck` and `tests/messages.test.ts`.
3. Read data through a function in `lib/`. Pages and components may not import `db/`: the lint rules refuse it.
4. `cacheComponents` is on in `next.config.ts`. Whatever reads the database, cookies or headers goes in a component inside `<Suspense>`, as in `app/[lang]/page.tsx`. A component that reads the database without reading cookies or headers first calls `await connection()` (from `next/server`) before it, or `pnpm build` tries to run the query while building, when there is no database.
5. Link to it with the language prefix, for example `/${lang}/<name>`.

## An API route

Route Handlers live under `app/api/`: `app/api/<name>/route.ts` answers `/api/<name>`.

1. **Wrap every handler in `route()`** from `lib/http/route.ts`. It refuses a write from another origin (`403 forbidden_origin`), adds a request id, logs one line without the body, and answers `500 internal` when the handler throws. Never log a body, a cookie or a credential yourself.
2. **Validate at the boundary.** Read the body with `readJsonBody()` from `lib/http/body.ts` (size-limited; it returns `undefined` instead of throwing), and parse it, and every URL parameter, with a Zod schema from `lib/<feature>/schema.ts` and `safeParse`. On failure answer `problem("invalid_input", 400)` before doing anything else. A schema lists only the fields a client may set.
3. **Answer with the helpers** in `lib/http/responses.ts`: `json(body, status)`, `noContent()` and `problem(code, status)`. Every error has the same shape, `{ "error": { "code": "invalid_input" } }`, with no message or detail. The codes are the `ProblemCode` type in that file; add one there only when none fits, and give it a message in both languages if the interface shows it.
4. **Data access** goes in `lib/<feature>/repository.ts`, the only place that imports `db/`.

## Whose data is it

Each account owns the rows created while it is signed in. The only source of an owner is `lib/identity`; never take one from the body, the URL or a header.

- **Routes**: `const owner = await getOwner();` and `if (owner === null) return problem("unauthorized", 401);` first, in every handler that reads or writes owned data. See `app/api/items/route.ts`.
- **Pages**: `const account = await getAccount();` inside the `<Suspense>` boundary, and a redirect to `/[lang]/sign-in` when it is `null`, as `List` does in `app/[lang]/page.tsx`. Both functions check the session in the database on every call, so signing out takes effect at once.
- Pass the `OwnerId` to every repository function and filter by it. A row that belongs to someone else is answered exactly like a missing one: `problem("not_found", 404)`. See `app/api/items/[id]/route.ts`.
- Better Auth's own routes live under `/api/auth`, in `app/api/auth/[...all]/route.ts`. Do not add routes of your own under that path.
- In the browser tests, give each test an account of its own: `createAccount(page.request)` signs the page in as a new person, and `newMember(browser)` makes a second one. Add a case to `e2e/identity.spec.ts` for every new route that reads or writes owned data: another account gets `404` and changes nothing, and nobody signed in gets `401`.

## The tests to add

- **Unit tests** in `tests/<feature>.test.ts` (Vitest, no database): every schema accepts what it should, refuses what it should, and drops fields the client may not set.
- **Browser and API tests** in `e2e/<feature>.spec.ts`: the page works in both languages and from the keyboard; the API answers the right status and error code for a valid request and an invalid one, for an unknown id if the route takes one, and `403` for a write without the `Origin` header if it writes. Tag one test of the main flow with `{ tag: "@mobile" }` so it also runs on a phone-sized screen. [test-isolation.md](test-isolation.md) explains how each test gets data of its own.
- Add a row for the route to the "Features" table in `AGENTS.md`: route, code and tests.

Then run `pnpm check` and `pnpm test:e2e`.
