## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm check` | Lint, type check, unit tests and production build |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Browser tests against a production build and a separate test database. Install the browser once with `pnpm exec playwright install chromium` |
| `pnpm db:generate` | Create a migration after editing `db/schema.ts` |
| `pnpm db:migrate` | Apply migrations to the database in `DATABASE_URL` |
| `pnpm build`, `pnpm start` | Production build and server |

## Production

The app needs two things from its host: a PostgreSQL database in `DATABASE_URL`, and a `PORT` to listen on (most hosts set it). On each release, run `pnpm db:migrate` before starting the new version with `pnpm start`.

- `GET /api/health` answers `200` when the process is up. It never touches the database.
- `GET /api/ready` answers `200` when the database is reachable and `503` when it is not.

Building does not need a database.

## Working with coding agents

`AGENTS.md` describes the project for coding agents: commands, where things are, and the rules the code enforces.

`stamp.json` records the generator version and options that created this project. It is only a record; the app does not read it.
