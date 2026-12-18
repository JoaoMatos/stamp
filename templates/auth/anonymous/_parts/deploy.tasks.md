## Scheduled cleanup

Expired visitor sessions and their items stay in the database until `pnpm db:prune` deletes them. Nothing runs it automatically: schedule it in the host, for example once a day, from the image the same way as the migration.

Serve the app over HTTPS: in production the session cookie is only sent over HTTPS, so without it visitors lose their list.
