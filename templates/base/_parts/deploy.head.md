# Deploy

The app runs on any host that runs a container image and provides a PostgreSQL database. Nothing in it depends on a particular host: everything it needs is in the `Dockerfile` and in the variables below.

## Build the image

```bash
docker build --tag app .
```

The image installs from `pnpm-lock.yaml` with the pnpm version pinned in `package.json`, builds the app and keeps only the runtime dependencies. Building needs no database and no variables. The image runs as an unprivileged user and contains the migrations in `drizzle/` with the code that applies them.

## Variables

Set them in the host, never in the image or in Git. `.env.example` lists the same names.

| Variable | Value |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string: `postgres://user:password@host:5432/database` |
| `PORT` | Port the server listens on. Most hosts set it; the image defaults to `3000` |
