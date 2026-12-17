## Rules the code enforces

These fail `pnpm check`, so follow them from the start.

- Only `lib/` imports `db/`. Pages, routes and components call functions in `lib/`.
- No type assertions (`as`), `any`, `@ts-ignore` or lint suppressions. Parse unknown data with Zod.
- Every API route is wrapped in `route()` from `lib/http/route.ts`. It adds the request id, the log line, the same-origin check on writes and a safe response when something throws.
- Every language has the same message keys. Add text to all of them.

## Limits

- Never log cookies, credentials, personal data or request bodies.
- Never reset or drop a database to recover from an error. Fix the migration and run it again.
- `pnpm setup:local` only manages this project's local database. For any other database use `pnpm db:migrate`.
- Do not deploy unless the user asks.
