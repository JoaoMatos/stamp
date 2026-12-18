## In this app

- A table that belongs to an account has `owner_id text not null` referencing `user.id` with `onDelete: "cascade"`, typed with `.$type<OwnerId>()`, and an index that starts with `owner_id`. Copy `items` in `db/schema.ts`. The cascade deletes an account's data with the account.
- The account tables (`user`, `session`, `account`, `verification`) are in `db/auth-schema.ts`, which Better Auth's tool writes. Never change them by hand or in `db/schema.ts`. `AGENTS.md`, under "Accounts", says how to regenerate that file when a Better Auth plugin needs tables; run `pnpm db:generate` after it, as for any other change.
