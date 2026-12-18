## In this app

- A table that belongs to a visitor has `owner_id uuid not null` referencing `sessions.id` with `onDelete: "cascade"`, typed with `.$type<OwnerId>()`, and an index that starts with `owner_id`. Copy `items` in `db/schema.ts`.
- The cascade is what lets `pnpm db:prune` delete an expired session together with everything it owns. A table without it would make the prune fail on the foreign key.
- `sessions` belongs to `lib/identity/`. Change it only to change how visitors are identified.
