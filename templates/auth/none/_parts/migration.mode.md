## In this app

- The example content of a table is written by `scripts/lib/seed.ts`, from `scripts/lib/seed-data.ts`. `pnpm setup:local` and the browser tests run it, and so does `pnpm db:seed`. When a migration changes a table that the seed fills, change the seed in the same commit: it must keep running safely more than once.
- Content that a release needs in production belongs in a migration, not in the seed: nothing runs the seed in production.
