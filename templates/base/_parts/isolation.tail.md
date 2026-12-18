## When a test leaks state

Signs: a test passes alone (`pnpm test:e2e e2e/<file>.spec.ts`) but fails with the others, fails only on the second run, or fails only in CI.

1. Find what it shares: a fixed name, title or email that another test also uses, a count of all the rows in a table that tests write to, or something another test wrote or deleted.
2. Give it data of its own: a new visitor as described above, values made unique with `crypto.randomUUID()`, and checks on its own rows only.
3. Run the whole suite twice in a row; both runs must pass.

Do not empty, reset or drop `app_test` to make a test pass, and never point the tests at the development database: the same leak would come back on the next run, and in CI.
