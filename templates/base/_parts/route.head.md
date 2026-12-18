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
