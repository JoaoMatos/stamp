## The tests to add

- **Unit tests** in `tests/<feature>.test.ts` (Vitest, no database): every schema accepts what it should, refuses what it should, and drops fields the client may not set.
- **Browser and API tests** in `e2e/<feature>.spec.ts`: the page works in both languages and from the keyboard; the API answers the right status and error code for a valid request and an invalid one, for an unknown id if the route takes one, and `403` for a write without the `Origin` header if it writes. Tag one test of the main flow with `{ tag: "@mobile" }` so it also runs on a phone-sized screen. [test-isolation.md](test-isolation.md) explains how each test gets data of its own.
- Add a row for the route to the "Features" table in `AGENTS.md`: route, code and tests.

Then run `pnpm check` and `pnpm test:e2e`.
