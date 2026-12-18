# Test isolation

No test, and no `pnpm evidence` run, reads or changes the data you see in `pnpm dev`.

## Unit tests: `pnpm test`

Vitest runs `tests/**/*.test.ts` in Node.js, with no database and no server. Test rules and schemas from `lib/` there. A test that needs the database or the browser belongs in `e2e/`.

## Browser and API tests: `pnpm test:e2e`

- **Their own database.** `e2e/support/env.ts` takes the server of your database from `DATABASE_URL` (the environment first, then `.env.local`) and uses another database on it, `app_test`. Before any test runs, `e2e/support/global-setup.ts` creates it if it does not exist and applies every migration (`e2e/support/test-database.ts`). The tests never connect to the development database, `app`.
- **Their own server.** `playwright.config.ts` builds the app and starts it with `pnpm start`, with `DATABASE_URL` pointing at `app_test`. It never reuses a server that is already running, so `pnpm dev` cannot answer the tests by mistake.
- **A fixed port, 3100**, apart from `pnpm dev`, which uses `PORT` from `.env.local` (3000, or the next free port). If something else uses 3100, Playwright stops and says the address is already used; pick another port with `E2E_PORT=3101 pnpm test:e2e`.
- **Direct database access** for arranging and checking state: `queryTestDatabase()` in `e2e/support/db.ts`. It only ever connects to `app_test`.
- **Parallel and cumulative.** Tests run in parallel (`fullyParallel`), and `app_test` keeps its rows from one run to the next. So no test may depend on another test, on the order they run in, on the database being empty, or on a count of all the rows in a table that tests write to.

## Evidence: `pnpm evidence`

`scripts/evidence.ts` runs `playwright.evidence.config.ts`: the same production build, against the same `app_test`, on port 3200 (`EVIDENCE_PORT` changes it). `e2e/evidence/flow.ts` walks the main flow once in Chromium and saves `evidence/01-<step>.png`, `evidence/02-<step>.png`, ... and `evidence/trace.zip`. The folder is emptied at the start of each run and Git ignores it. The server stops when the flow ends, and the command exits with an error if any step fails. Do not run it at the same time as `pnpm test:e2e`: both build into `.next/`.

## An account of their own

Each test signs up a new person, so it starts with an account that owns nothing, whatever earlier runs left in `app_test`. The helpers are in `e2e/support/visitor.ts`:

- `newPerson()`: a name, a random `@example.com` email and a password. Never use a fixed email: the second run would find it taken.
- `createAccount(page.request)`: signs up through the API; the page is signed in afterwards. `openList()` does that and opens the list.
- `newMember(browser)`: a second browser with its own account. `newVisitor(browser)`: a second browser nobody is signed in to. `registerPerson(browser)`: an account that is signed in nowhere. Close the contexts you open.
- `actAsNewVisitor(page)`: call it before signing in or up through the page. Better Auth limits sign-in attempts per client address, read from `X-Forwarded-For`, and all the tests run on one machine; each helper gives its browser an address of its own, so tests never use up each other's attempts.

## What `pnpm evidence` shows

1. `01-sign-up.png`: the sign-up form, filled in.
2. `02-signed-in.png`: the new account's empty list.
3. `03-item-added.png`: the list with an item added.
4. `04-signed-out.png`: the sign-in page after signing out.
5. `05-signed-in-again.png`: the same item, after signing in again.

The account is a throwaway one with a random `@example.com` address, created for the run in `app_test`. Its email shows in the screenshots, and the trace contains its password as typed and its session cookie. They are worthless outside that database; no other personal data is recorded.

## When a test leaks state

Signs: a test passes alone (`pnpm test:e2e e2e/<file>.spec.ts`) but fails with the others, fails only on the second run, or fails only in CI.

1. Find what it shares: a fixed name, title or email that another test also uses, a count of all the rows in a table that tests write to, or something another test wrote or deleted.
2. Give it data of its own: a new visitor as described above, values made unique with `crypto.randomUUID()`, and checks on its own rows only.
3. Run the whole suite twice in a row; both runs must pass.

Do not empty, reset or drop `app_test` to make a test pass, and never point the tests at the development database: the same leak would come back on the next run, and in CI.
