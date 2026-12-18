# Add a migration

The tables are defined in `db/schema.ts`. Drizzle Kit compares that file with the last snapshot in `drizzle/meta/` and writes the SQL that turns one into the other. The SQL files in `drizzle/` are applied in order and each is recorded in the database, so it never runs twice.

## Steps

1. **Change `db/schema.ts`.** Follow the tables already there: a `uuid` primary key with `defaultRandom()`, `created_at` and `updated_at` with time zone, and an index for the columns you filter or sort by.
2. **Generate the migration**, with a name that says what it does:

   ```bash
   pnpm db:generate --name add_<table>
   ```

   It writes a new numbered `.sql` file in `drizzle/` and a snapshot in `drizzle/meta/`. It needs no database.
3. **Read the SQL.** Check that it does only what you meant: nothing you want to keep is dropped, and a new `not null` column on a table that already has rows has a default.
4. **Apply it** to your local database:

   ```bash
   pnpm db:migrate
   ```

   It applies the migrations that have not run yet to the database in `DATABASE_URL` (locally, the one in `.env.local`). `pnpm test:e2e` and `pnpm evidence` apply them to the test database themselves each time they start.
5. **Run** `pnpm check` and `pnpm test:e2e`.

## Rules

- **Never edit or delete a migration that has been applied anywhere**, your own local database included. Databases that already ran it would not run it again, and would differ from new ones. To change something, add another migration.
- **Add and remove in separate migrations.** When one run of `pnpm db:generate` both removes a table or column and adds one, Drizzle Kit asks whether it was renamed. Without a terminal it stops with "Interactive prompts require a TTY terminal" and writes nothing. Add the new table or column, generate; then remove the old one, generate again.
- **Do not rename.** Add the new column, copy the data in the same migration, move the code to it, and drop the old column in a later release.
- **Stay compatible with the code before it.** The migration runs while the previous version may still be serving, so add a column before the code uses it and drop it one release after the code stops using it. The release order is in [deploy/README.md](deploy/README.md).
- **If `pnpm db:migrate` fails**, the pending migrations are rolled back together. Read the error, fix the migration that failed (it was never applied), and run it again. Never reset or drop a database to get past an error.

## In this app

- A table that belongs to an account has `owner_id text not null` referencing `user.id` with `onDelete: "cascade"`, typed with `.$type<OwnerId>()`, and an index that starts with `owner_id`. Copy `items` in `db/schema.ts`. The cascade deletes an account's data with the account.
- The account tables (`user`, `session`, `account`, `verification`) are in `db/auth-schema.ts`, which Better Auth's tool writes. Never change them by hand or in `db/schema.ts`. `AGENTS.md`, under "Accounts", says how to regenerate that file when a Better Auth plugin needs tables; run `pnpm db:generate` after it, as for any other change.
