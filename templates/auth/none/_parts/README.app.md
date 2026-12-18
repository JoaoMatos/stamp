## What it does

A public catalogue that everyone can read and nobody can edit. No account is needed and the app stores nothing about its visitors.

- The example content is a short list of trees, in English and Portuguese. It lives in `scripts/lib/seed-data.ts`; replace it with your own.
- `pnpm db:seed` writes that content to the database. It is safe to repeat. `pnpm setup:local` runs it for you locally; in production, run it yourself if you want the example content there.
- Visitors can switch language in the header.
