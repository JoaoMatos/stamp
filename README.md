# Stamp

Stamp creates a new web app from a fixed stack. The same options always produce the same files, byte for byte.

It is built to be run by coding agents. When an agent is asked for a new web app, it runs Stamp instead of choosing a stack, so every project starts from the same base. Stamp never asks questions: the agent asks the user, then passes the answers as options.

## Start a new app

You do not run Stamp yourself. You set up your coding agent once, then ask it for an app.

Once per machine, with Node.js 22.18 or newer:

```bash
git clone https://github.com/JoaoMatos/stamp.git
cd stamp
node scripts/install-agents.ts
```

This tells Claude Code, Codex and Antigravity to use Stamp for new web apps. It writes one instruction file per agent and nothing else; [agents/README.md](agents/README.md) says where, and how to remove it. Keep the `stamp` folder where it is: the agents run Stamp from it.

Then, for every new app:

1. Start Docker. The app's local database runs in it. You also need pnpm.
2. Open your agent in the folder where you keep your projects. Stamp creates the app in a new folder there.
3. Describe the app in your own words, for example: *"A web app where people sign up and keep a list of the books they read."* Do not name a framework or a database.
4. Answer what your description left open. There are at most three questions: who uses the app and whether each person has their own data, which language the interface starts in, and where it will be hosted.
5. Confirm the options the agent shows you. It then creates the app, installs it, starts the database, runs the checks and starts the app at a local address.
6. Ask for the real feature. The new app is a working app with a small demo in it. Its `AGENTS.md` and the guides in `docs/` tell the agent how to replace the demo, add a page and change the database.

## Status

Version 0.1.0 is feature-complete and tagged `v0.1.0`. It is not published as a package: it runs from a Git checkout. CI runs the generator's checks on Linux, macOS and Windows, and proves one generated app per identity mode on Linux.

| Area | Available now |
|---|---|
| `--auth` | `none` (public read-only catalogue), `anonymous` (private list, no account), `better-auth` (accounts with email and password, private list) |
| `--deploy` | `none`, `railway` (configured, not validated in production) |
| `--locale` | `pt-PT`, `en` (both ship in every app; this sets the starting one) |
| Agent instructions | Claude Code, Codex, Antigravity: a standing instruction to use Stamp for new web apps, installed with `pnpm agents:install` ([agents/](agents/README.md)) |

Every value of the 0.1 contract is available. A value that enters the contract before it is built is refused with a clear error, so Stamp never generates a half-built app.

## The generated app

Next.js 16, React 19, TypeScript, PostgreSQL, Drizzle, Zod 4, Tailwind CSS 4, shadcn/ui components, Vitest and Playwright, with pnpm and a local PostgreSQL in Docker Compose. Apps with accounts add Better Auth. It is ordinary code with no dependency on Stamp.

Every app ships with what an agent needs to carry on and a person needs to trust the result:

- `AGENTS.md`, a short map of the project with its commands, rules and features, pointing to guides in `docs/` for the usual next steps: replace the demo feature, add a route, add a migration, keep tests isolated, and deploy. Each guide is written against that app's own files.
- `pnpm evidence`, which walks the app's main flow in a real browser against the test database and saves numbered screenshots and a Playwright trace in `evidence/`, which Git ignores.
- `.github/workflows/ci.yml`, which installs from the lockfile, runs `pnpm check` and the browser tests against PostgreSQL on every push and pull request, with no secrets and no deploy. It is checked with actionlint but has not run on GitHub yet.

Every app also has a production `Dockerfile` and a deploy guide, `docs/deploy/README.md`, that work on any host that runs containers. `--deploy railway` adds Railway's configuration (`.railway/railway.ts`) and `docs/deploy/railway.md`, and changes nothing else. Nobody has deployed with that configuration yet. Stamp never deploys anything.

## Use

Stamp needs Node.js 22.18 or newer and has no runtime dependencies, so it runs straight from a checkout:

```bash
node src/cli.ts describe --json
node src/cli.ts create my-app --auth better-auth --json
node src/cli.ts verify my-app --json
```

| Command | What it does |
|---|---|
| `describe` | Lists the options, their values, and the questions to ask the user, each answer mapped to an option. Writes nothing. |
| `create <name>` | Creates the app in a new folder called `<name>` inside the current directory. |
| `verify <folder>` | Compares a generated folder with what its recorded options produce: missing, changed and extra files. Writes nothing. |

| Option of `create` | Values | Default |
|---|---|---|
| `<name>` | Lowercase ASCII letters, digits and single hyphens, starting with a letter | Required |
| `--auth` | `none`, `anonymous`, `better-auth` | Required |
| `--deploy` | `none`, `railway` | `none` |
| `--locale` | `pt-PT`, `en` | `pt-PT` |
| `--dry-run` | Report what would be created without writing | Off |
| `--json` | Machine-readable output, for results and for errors | Off |

After `create`, the app is set up, checked and started with:

```bash
cd my-app
pnpm install --frozen-lockfile
pnpm setup:local
pnpm check
pnpm dev
```

Exit codes: `0` success, `1` internal failure, `2` invalid arguments, `3` unusable destination, `4` `verify` found differences. On `2` and `3` nothing is written.

## What "deterministic" means here

The same Stamp version and the same options produce the same relative paths and the same bytes in every file, on any machine, operating system, time zone and system language. That covers everything Stamp writes, including the lockfile and the database migrations. It does not cover what appears afterwards: `node_modules`, `.next`, `.env.local`, Docker volumes and database contents.

How that is kept true:

- Generation is a pure function of the options and of the templates in this repository. It reads no clock, environment variable, network or system locale, uses no random values and runs no external tool.
- Lockfiles, migrations and interface components are produced ahead of time by the maintenance commands below, reviewed, and stored in `templates/`. Generation only copies them.
- Every dependency of the generated app has an exact version, and the package manager version is pinned.
- Secrets are never generated. The app ships `.env.example` with placeholders; `pnpm setup:local` creates real local values in `.env.local`, which Git ignores.
- Each app carries `stamp.json`: the Stamp version, the options, the hash of every file and one hash for the whole tree. `verify` regenerates in memory and compares.
- `golden/` stores the tree hash of every available combination and one complete app per identity mode. A change to the output shows up as a reviewable diff.

Generation happens once. Stamp does not update an app that already exists.

## Repository layout

| Path | Contents |
|---|---|
| `src/cli.ts` | The commands `describe`, `create` and `verify` |
| `src/options.ts` | Validation, defaults and normalization of options |
| `src/generate.ts` | The pure function from options to a file map |
| `src/manifest.ts` | Dependencies, scripts and ignore rules per variant |
| `src/record.ts` | The generation record, hashes and `verify` |
| `templates/base/` | What every app has |
| `templates/features/items/` | The private list, shared by the modes where each person has their own data |
| `templates/auth/<mode>/` | What one identity mode adds, including its migrations |
| `templates/deploy/<target>/` | What one deploy target adds. Only files; tests check that it changes nothing else |
| `templates/locks/` | One stored lockfile per set of dependencies |
| `golden/` | Reference hashes and reference apps |
| `tests/` | Tests of the generator |
| `scripts/` | Maintenance commands |
| `agents/` | The standing instruction that tells coding agents to use Stamp, and how it is installed |

Template layers only add files. Two layers writing the same path is an error. In templates, a leading `dot_` in a file name becomes `.` in the app, and files in a layer's `_parts/` folder are fragments of documents that several layers contribute to.

## Develop

```bash
pnpm install
pnpm check          # type check and tests of the generator; no network or Docker
```

Maintenance commands. These are the only ones that use the network, and only people changing Stamp run them:

| Command | When |
|---|---|
| `pnpm update:locks` | After changing a dependency version in `src/manifest.ts` |
| `node scripts/update-migrations.ts <auth> <name>` | After changing a `db/schema.ts` template |
| `node scripts/update-auth-schema.ts` | After changing the Better Auth version or its configuration. Rewrites the stored Better Auth tables |
| `pnpm update:golden` | After any intended change to the output. Review the diff |
| `node scripts/prove.ts [auth]` | Generates an app outside the repository, installs it, sets it up, runs its checks, browser tests and `pnpm evidence`, checks that Git sees exactly the generated files, and verifies it. Needs Docker and `pnpm exec playwright install chromium` |
| `node scripts/prove-image.ts [auth]` | Builds the production image of a generated app, applies the migrations from it against a throwaway PostgreSQL, starts it and checks it over HTTP, then removes everything it created. Needs Docker with Buildx. Deploys nothing |
| `node scripts/check-combinations.ts [auth...]` | For every combination of options: generate, `pnpm install --frozen-lockfile`, the app's `pnpm check`, and `verify` |
| `node scripts/sync-work.ts [auth]` | Writes the templates over a working copy in `.work/` while editing them |
| `pnpm prove:distribution` | Copies exactly what Git would ship to a new folder, installs it, runs `pnpm check`, creates one app per identity mode and compares their hashes with `golden/`. No Docker |
| `pnpm agents:install` | Installs, updates or removes the instruction in `agents/` for each coding agent on this machine. See [agents/README.md](agents/README.md) |

## License

Stamp is under the [MIT License](LICENSE).

The apps it generates are yours. Everything in `templates/` and `golden/`, and so every file Stamp writes into an app, is under [MIT No Attribution](LICENSE-TEMPLATES): use it for anything, with no notice to keep and no mention of Stamp.

The one exception is code that came from other projects. The interface components in `components/ui/` are adapted from shadcn/ui, and the framework section of the generated `AGENTS.md` comes from Next.js. Both are MIT, and `components/ui/NOTICE.md` in each app carries the notice that the components need. An app's dependencies keep their own licenses.
