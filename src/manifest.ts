import type { AuthMode, DeployTarget, Options } from "./options.ts";

/** Pinned so every generated app declares the same toolchain. */
export const PACKAGE_MANAGER = "pnpm@11.22.0";
export const NODE_ENGINE = ">=24";

type Versions = Readonly<Record<string, string>>;

/**
 * Every dependency has an exact version. A range would let the same
 * generator version produce apps that resolve differently over time.
 */
const BASE_DEPENDENCIES: Versions = {
  "@base-ui/react": "1.9.0",
  "class-variance-authority": "0.7.1",
  cn: "0.5.2",
  "drizzle-orm": "0.45.4",
  "lucide-react": "1.93.0",
  next: "16.5.2",
  pg: "8.23.1",
  react: "19.3.1",
  "react-dom": "19.3.1",
  "server-only": "0.0.1",
  zod: "4.6.7",
};

const BASE_DEV_DEPENDENCIES: Versions = {
  "@playwright/test": "1.66.0",
  "@tailwindcss/turbopack": "4.3.5",
  "@types/node": "24.19.5",
  "@types/pg": "8.23.1",
  "@types/react": "19.3.4",
  "@types/react-dom": "19.3.0",
  "drizzle-kit": "0.31.11",
  eslint: "10.17.0",
  "eslint-config-next": "16.5.2",
  tailwindcss: "4.3.5",
  typescript: "6.0.3",
  vitest: "5.1.2",
};

const BASE_SCRIPTS: Versions = {
  build: "next build",
  check: "pnpm lint && pnpm typecheck && pnpm test && pnpm build",
  "db:generate": "drizzle-kit generate",
  "db:migrate": "node scripts/db-migrate.ts",
  dev: "node scripts/dev.ts",
  evidence: "node scripts/evidence.ts",
  lint: "eslint --max-warnings 0",
  "setup:local": "node scripts/setup-local.ts",
  start: "next start",
  test: "vitest run",
  "test:e2e": "playwright test",
  typecheck: "next typegen && tsc --noEmit",
};

interface AuthVariant {
  /** Template layers this mode adds to `base`, in order. */
  readonly layers: readonly string[];
  /** Apps with the same dependencies share one stored lockfile. */
  readonly lockSet: string;
  readonly dependencies: Versions;
  readonly devDependencies: Versions;
  readonly scripts: Versions;
}

const AUTH_VARIANTS: Record<AuthMode, AuthVariant> = {
  none: {
    layers: ["auth/none"],
    lockSet: "core",
    dependencies: {},
    devDependencies: {},
    scripts: { "db:seed": "node scripts/db-seed.ts" },
  },
  anonymous: {
    layers: ["features/items", "auth/anonymous"],
    lockSet: "core",
    dependencies: {},
    devDependencies: {},
    scripts: { "db:prune": "node scripts/db-prune.ts" },
  },
  "better-auth": {
    layers: ["features/items", "auth/better-auth"],
    lockSet: "better-auth",
    dependencies: { "better-auth": "1.7.30" },
    devDependencies: {},
    scripts: {},
  },
};

/**
 * A deploy target only adds files: the app itself is host-neutral and the
 * same for every target. Tests hold every target to that.
 */
const DEPLOY_LAYERS: Record<DeployTarget, readonly string[]> = {
  none: [],
  railway: ["deploy/railway"],
};

/** Every stored lockfile, by name. */
export const LOCK_SETS: readonly string[] = [...new Set(Object.values(AUTH_VARIANTS).map((variant) => variant.lockSet))];

/**
 * What the generated `.gitignore` excludes. `verify` reads the same list to
 * decide which files on disk are not part of the generated tree, so the two
 * can never disagree. Supported syntax: a plain name (matches at any depth),
 * a trailing `/` (directories only), a leading `/` (project root only) and
 * `*` inside a name.
 */
export const IGNORE_PATTERNS: readonly string[] = [
  "node_modules/",
  "/.next/",
  "/out/",
  "/build/",
  "/coverage/",
  "/test-results/",
  "/playwright-report/",
  "/evidence/",
  ".env",
  ".env.*",
  "*.tsbuildinfo",
  "next-env.d.ts",
  "*.pem",
  ".DS_Store",
  "*.log",
];

/** Never ignored, even though `.env.*` would match it. */
export const KEEP_PATTERNS: readonly string[] = [".env.example"];

export interface Variant {
  readonly layers: readonly string[];
  /** Apps with the same dependencies share one stored lockfile. */
  readonly lockSet: string;
  readonly dependencies: Versions;
  readonly devDependencies: Versions;
  readonly scripts: Versions;
}

export function resolveVariant(options: Options): Variant {
  const auth = AUTH_VARIANTS[options.auth];
  return {
    layers: ["base", ...auth.layers, ...DEPLOY_LAYERS[options.deploy]],
    lockSet: auth.lockSet,
    dependencies: { ...BASE_DEPENDENCIES, ...auth.dependencies },
    devDependencies: { ...BASE_DEV_DEPENDENCIES, ...auth.devDependencies },
    scripts: { ...BASE_SCRIPTS, ...auth.scripts },
  };
}
