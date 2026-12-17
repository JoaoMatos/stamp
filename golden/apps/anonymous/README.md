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

Each visitor gets a private list: add items, mark them as done, delete them. No account is needed. The list is tied to a cookie in the visitor's browser, so another browser starts with an empty list.

- A session starts the first time a visitor adds an item, and lasts 30 days from its last use.
- `pnpm db:prune` deletes expired sessions and their items. Schedule it where you host the app.
- The interface is available in English and Portuguese. Visitors can switch in the header.

The session cookie is marked `Secure` in production, so a production build needs HTTPS (or `localhost`) for the list to be remembered.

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
