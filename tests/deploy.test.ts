import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { compare } from "../src/files.ts";
import { goldenCombinations, goldenKey, goldenOptions } from "../src/golden.ts";
import { AVAILABLE, type DeployTarget, normalizeOptions, type Options } from "../src/options.ts";
import { generateApp } from "../src/record.ts";
import { listTree, REPO_ROOT } from "./helpers.ts";

// Deploying is decoupled from the app: everything an app needs in
// production is host-neutral and in every app, and a deploy target is a
// layer that only adds files. These tests hold every target to that.

const TEMPLATES = join(REPO_ROOT, "templates");
const RAILWAY_LAYER = "deploy/railway/";

/** Every pair of identity mode and starting language. */
const APPS: ReadonlyArray<{ auth: Options["auth"]; locale: Options["locale"] }> = AVAILABLE.auth.flatMap((auth) =>
  AVAILABLE.locale.map((locale) => ({ auth, locale })),
);

function app(auth: Options["auth"], locale: Options["locale"], deploy: DeployTarget): ReadonlyMap<string, string> {
  return generateApp(normalizeOptions({ name: "sample-app", auth, locale, deploy })).files;
}

/** Output paths of the files a layer adds, with `dot_` turned into `.`. */
function layerPaths(layer: string): string[] {
  return listTree(join(TEMPLATES, layer))
    .map((path) =>
      path
        .split("/")
        .map((part) => (part.startsWith("dot_") ? `.${part.slice(4)}` : part))
        .join("/"),
    )
    .sort(compare);
}

test("the railway variant is the none variant plus files: every shared file is byte-identical", () => {
  const added = layerPaths(RAILWAY_LAYER);
  assert.ok(added.length > 0);
  for (const { auth, locale } of APPS) {
    const where = `auth=${auth} locale=${locale}`;
    const none = app(auth, locale, "none");
    const railway = app(auth, locale, "railway");
    for (const [path, content] of none) {
      if (path === "stamp.json") continue;
      assert.ok(railway.has(path), `${where}: ${path} is missing from the railway variant`);
      assert.equal(railway.get(path), content, `${where}: ${path} differs between none and railway`);
    }
    const extra = [...railway.keys()].filter((path) => !none.has(path));
    assert.deepEqual(extra, added, `${where}: the railway variant adds exactly the files of its layer`);
  }
});

test("outside the Railway layer, nothing mentions Railway", () => {
  for (const path of listTree(TEMPLATES)) {
    if (path.startsWith(RAILWAY_LAYER)) continue;
    assert.ok(!/railway/i.test(path), `templates/${path}: the path mentions Railway`);
    const content = readFileSync(join(TEMPLATES, path), "utf8");
    assert.ok(!/railway/i.test(content), `templates/${path} mentions Railway`);
  }
  for (const { auth, locale } of APPS) {
    for (const [path, content] of app(auth, locale, "none")) {
      const where = `auth=${auth} locale=${locale} deploy=none: ${path}`;
      assert.ok(!/railway/i.test(path), `${where}: the path mentions Railway`);
      assert.ok(!/railway/i.test(content), `${where} mentions Railway`);
    }
  }
});

/** Variables the app may read: those in .env.example, plus these, which no host sets for it. */
const STANDARD_VARIABLES = new Set(["NODE_ENV", "CI", "E2E_PORT", "EVIDENCE_PORT"]);
/** Prefixes of variables that hosting platforms set for themselves. */
const HOST_PREFIXES = /\b(?:(?:RAILWAY|VERCEL|RENDER|FLY|HEROKU|NETLIFY|KOYEB|CF_PAGES|AWS|GOOGLE_CLOUD)_[A-Z0-9_]+|K_SERVICE)\b/;
const CODE = /(\.(ts|tsx|mts|mjs|js|jsx|sh)|(^|\/)Dockerfile)$/;

/** Names the code reads from the environment, directly or through a schema parsed from `process.env`. */
function variablesRead(content: string): string[] {
  const names = [...content.matchAll(/process\.env(?:\.([A-Z_][A-Z0-9_]*)|\[["']([A-Z_][A-Z0-9_]*)["']\])/g)].map(
    (match) => match[1] ?? match[2] ?? "",
  );
  if (content.includes("safeParse(process.env)")) {
    names.push(...[...content.matchAll(/^\s+([A-Z][A-Z0-9_]*):/gm)].map((match) => match[1] ?? ""));
  }
  return names;
}

test("no app code reads a host-specific environment variable, in any variant", () => {
  let checked = 0;
  for (const combination of goldenCombinations()) {
    const files = generateApp(goldenOptions(combination)).files;
    const declared = new Set(
      (files.get(".env.example") ?? "")
        .split("\n")
        .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
        .map((line) => line.slice(0, line.indexOf("="))),
    );
    for (const [path, content] of files) {
      if (!CODE.test(path)) continue;
      const where = `${goldenKey(combination)}: ${path}`;
      const host = HOST_PREFIXES.exec(content);
      assert.equal(host, null, `${where} names ${host?.[0]}, a variable that belongs to a host`);
      for (const name of variablesRead(content)) {
        checked += 1;
        assert.ok(
          declared.has(name) || STANDARD_VARIABLES.has(name),
          `${where} reads ${name}, which .env.example does not declare`,
        );
      }
    }
  }
  assert.ok(checked > 0, "the scan found the variables the app reads");
});

test("every app carries a host-neutral production image and a deploy guide", () => {
  for (const combination of goldenCombinations()) {
    const files = generateApp(goldenOptions(combination)).files;
    const where = goldenKey(combination);
    const dockerfile = files.get("Dockerfile") ?? "";
    const ignore = (files.get(".dockerignore") ?? "").split("\n");
    const guide = files.get("docs/deploy/README.md") ?? "";

    const bases = [...dockerfile.matchAll(/^FROM (\S+)/gm)].map((match) => match[1] ?? "");
    const external = bases.filter((base) => base.includes(":"));
    assert.ok(external.length > 0, `${where}: Dockerfile has a base image`);
    for (const base of external) assert.match(base, /^node:\d+\.\d+\.\d+-[a-z]+-slim$/, `${where}: pinned base`);
    assert.match(dockerfile, /^USER node$/m, `${where}: the image runs as a non-root user`);
    assert.match(dockerfile, /pnpm install --frozen-lockfile --prod/, `${where}: runtime without devDependencies`);
    assert.ok(!/^(ARG|ENV) .*(SECRET|PASSWORD|TOKEN|DATABASE_URL)/m.test(dockerfile), `${where}: no secret in the image`);
    for (const pattern of [".env", ".env.*", "node_modules", ".next", ".git"]) {
      assert.ok(ignore.includes(pattern), `${where}: .dockerignore keeps ${pattern} out of the image`);
    }

    // The guide covers every variable the app declares, whichever modules it has.
    for (const line of (files.get(".env.example") ?? "").split("\n")) {
      const name = /^([A-Z_][A-Z0-9_]*)=/.exec(line)?.[1];
      if (name !== undefined) assert.ok(guide.includes(`\`${name}\``), `${where}: the deploy guide covers ${name}`);
    }
    for (const route of ["/api/health", "/api/ready", "pnpm db:migrate"]) {
      assert.ok(guide.includes(route), `${where}: the deploy guide mentions ${route}`);
    }
  }
});

test("the Railway configuration builds the Dockerfile, migrates first and waits for readiness", () => {
  for (const { auth, locale } of APPS) {
    const config = app(auth, locale, "railway").get(".railway/railway.ts") ?? "";
    assert.match(config, /builder: "DOCKERFILE", dockerfilePath: "Dockerfile"/);
    assert.match(config, /preDeploy: "pnpm db:migrate"/);
    assert.match(config, /healthcheck: "\/api\/ready"/);
    assert.match(config, /managed: false/, "no variable, and so no secret, is written in the file");
    const guide = app(auth, locale, "railway").get("docs/deploy/railway.md") ?? "";
    assert.match(guide, /Configured, not validated in production/);
  }
});
