# __STAMP_APP_NAME__

A web app built with Next.js, React, TypeScript, PostgreSQL, Drizzle, Zod and Tailwind CSS.

## Run it locally

You need Node.js 24 or newer, pnpm and Docker (Docker Desktop, or Docker Engine with Colima).

```bash
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

`pnpm setup:local` creates `.env.local`, starts a PostgreSQL container that belongs to this project only, and applies the database migrations. It prints the address of the app. You can run it again at any time; it keeps your data.
