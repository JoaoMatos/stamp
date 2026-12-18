# Production image. It runs on any host that runs containers; see
# docs/deploy/README.md. Building needs no database and no variables.
#
#   docker build --tag app .
#
# The same image starts the server (the default command) and runs one-off
# tasks such as `pnpm db:migrate`, so a release can migrate from a separate
# container before the new version starts.

FROM node:24.24.0-trixie-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# Exactly the pnpm version that package.json pins in "packageManager".
COPY package.json ./
RUN npm install --global "$(node --print 'require("./package.json").packageManager')" \
  && npm cache clean --force

# Every dependency, to build the app.
FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && rm -rf .next/cache

# Runtime dependencies only, from the same lockfile. Migrations and the
# server need nothing else. Copying the files from the build stage makes
# this install wait for the build instead of running beside it, which keeps
# the memory a build needs to one install at a time.
FROM base AS runtime-dependencies
COPY --from=build /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

FROM base AS runtime
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=runtime-dependencies /app/node_modules ./node_modules
# The source stays in the image: `scripts/` and `drizzle/` are what
# `pnpm db:migrate` runs, and Node.js runs those TypeScript files directly.
COPY . .
# The server writes its cache under .next, so that folder belongs to the
# unprivileged user. Everything else stays read-only for it.
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3000
# Listens on PORT, on every interface (IPv4 and IPv6).
CMD ["node", "node_modules/next/dist/bin/next", "start"]
