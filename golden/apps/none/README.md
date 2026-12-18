# golden-app

A web app built with Next.js, React, TypeScript, PostgreSQL, Drizzle, Zod and Tailwind CSS.

## Run it locally

You need Node.js 24 or newer, pnpm and Docker (Docker Desktop, or Docker Engine with Colima).

```bash
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

`pnpm setup:local` creates `.env.local`, starts a PostgreSQL container that belongs to this project only, and applies the database migrations. It prints the address of the app. You can run it again at any time; it keeps your data.

## What it does

A public catalogue that everyone can read and nobody can edit. No account is needed and the app stores nothing about its visitors.

- The example content is a short list of trees, in English and Portuguese. It lives in `scripts/lib/seed-data.ts`; replace it with your own.
- `pnpm db:seed` writes that content to the database. It is safe to repeat. `pnpm setup:local` runs it for you locally; in production, run it yourself if you want the example content there.
- Visitors can switch language in the header.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm check` | Lint, type check, unit tests and production build |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Browser tests against a production build and a separate test database. Install the browser once with `pnpm exec playwright install chromium` |
| `pnpm evidence` | Shows that the app works: walks its main flow in a browser, against the test database, and saves a screenshot of each step and a trace in `evidence/` (ignored by Git) |
| `pnpm db:generate` | Create a migration after editing `db/schema.ts` |
| `pnpm db:migrate` | Apply migrations to the database in `DATABASE_URL` |
| `pnpm build`, `pnpm start` | Production build and server |

## Production

The app needs two things from its host: a PostgreSQL database in `DATABASE_URL`, and a `PORT` to listen on (most hosts set it). On each release, run `pnpm db:migrate` before starting the new version with `pnpm start`.

- `GET /api/health` answers `200` when the process is up. It never touches the database.
- `GET /api/ready` answers `200` when the database is reachable and `503` when it is not.

Building does not need a database. The `Dockerfile` builds a production image that runs on any host that runs containers; [docs/deploy/README.md](docs/deploy/README.md) explains the variables, the release order and the checks.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: it installs from the lockfile, runs `pnpm check`, starts PostgreSQL with `pnpm setup:local` and runs `pnpm test:e2e`. It needs no secrets and deploys nothing. When the browser tests fail, the Playwright report is attached to the run.

## Working with coding agents

`AGENTS.md` describes the project for coding agents: commands, where things are, and the rules the code enforces. The guides in `docs/` cover the usual next steps, starting with [replacing the demo](docs/replace-the-demo.md).

`stamp.json` records the generator version and options that created this project. It is only a record; the app does not read it.
