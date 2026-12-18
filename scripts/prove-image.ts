/**
 * Maintenance: prove that the production image of a generated app works.
 *
 * Generates an app outside this repository (under `~/.cache/stamp`, or
 * STAMP_PROVE_DIR), builds its `Dockerfile`, applies the migrations from the
 * image against a throwaway PostgreSQL, starts a container from the image
 * and checks it over HTTP. Deploys nothing. Needs Docker with Buildx and the
 * network on the first run.
 *
 * Everything it creates has a name that starts with `stamp-prove-image-`
 * and a random suffix, and is removed by exact name at the end: the
 * containers, the network, the image, the build container with its cache,
 * and the folder. The PostgreSQL and BuildKit images are removed too if
 * this run pulled them.
 *
 * The build runs in its own BuildKit container with a memory cap
 * (STAMP_BUILD_MEMORY, default 1300m), so a build that runs out of memory
 * fails alone instead of making the kernel kill other containers on a small
 * Docker VM.
 *
 * Usage: node scripts/prove-image.ts [auth] [--keep]
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { catalogueSize, firstUse, waitFor } from "./lib/first-use.ts";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const auth = args.find((arg) => !arg.startsWith("--")) ?? "anonymous";
const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const buildMemory = process.env["STAMP_BUILD_MEMORY"] ?? "1300m";

const id = `stamp-prove-image-${randomBytes(4).toString("hex")}`;
const names = {
  builder: `${id}-builder`,
  image: `${id}:latest`,
  network: id,
  database: `${id}-db`,
  app: `${id}-app`,
  task: `${id}-task`,
};

const workspace = process.env["STAMP_PROVE_DIR"] ?? join(homedir(), ".cache", "stamp");
mkdirSync(workspace, { recursive: true });
const root = realpathSync(mkdtempSync(join(workspace, "prove-image-")));
const appName = "image-demo";
const app = join(root, appName);

const timings: Array<[string, number]> = [];
const verified: string[] = [];
const created = { builder: false, image: false, network: false, containers: new Set<string>(), pulled: new Array<string>() };

interface Result {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function run(command: string, commandArgs: readonly string[], cwd = root): Result {
  const result = spawnSync(command, commandArgs, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function step(label: string, command: string, commandArgs: readonly string[], cwd = root): string {
  const startedAt = performance.now();
  const result = run(command, commandArgs, cwd);
  const seconds = (performance.now() - startedAt) / 1000;
  timings.push([label, seconds]);
  if (result.status !== 0) {
    console.error(`${result.stdout}${result.stderr}`);
    throw new Error(`${label} failed (exit ${result.status})`);
  }
  console.log(`ok  ${label} (${seconds.toFixed(1)}s)`);
  return result.stdout;
}

function check(condition: boolean, fact: string, detail = ""): void {
  if (!condition) throw new Error(`Not true: ${fact}${detail === "" ? "" : ` (${detail})`}`);
  verified.push(fact);
  console.log(`ok  ${fact}`);
}

/** A one-off container from the image, as a release task would run it. */
function task(label: string, env: Readonly<Record<string, string>>, command: readonly string[]): string {
  const envArgs = Object.entries(env).flatMap(([key, value]) => ["--env", `${key}=${value}`]);
  created.containers.add(names.task);
  const output = step(label, "docker", [
    "run",
    "--rm",
    "--name",
    names.task,
    "--network",
    names.network,
    "--memory",
    "256m",
    ...envArgs,
    names.image,
    ...command,
  ]);
  created.containers.delete(names.task);
  return output;
}

function imageExists(image: string): boolean {
  return run("docker", ["image", "inspect", image]).status === 0;
}

function cleanUp(): void {
  if (keep) {
    console.log(`\nKept ${app}, image ${names.image}, builder ${names.builder}.`);
    console.log(`Containers: ${[...created.containers].join(", ") || "none"}; network ${names.network}.`);
    return;
  }
  const removed: string[] = [];
  for (const container of created.containers) {
    if (run("docker", ["rm", "--force", "--volumes", container]).status === 0) removed.push(container);
  }
  if (created.network && run("docker", ["network", "rm", names.network]).status === 0) removed.push(names.network);
  if (created.image && run("docker", ["image", "rm", names.image]).status === 0) removed.push(names.image);
  if (created.builder && run("docker", ["buildx", "rm", names.builder]).status === 0) removed.push(names.builder);
  for (const image of created.pulled) {
    if (image !== "" && run("docker", ["image", "rm", image]).status === 0) removed.push(image);
  }
  rmSync(root, { recursive: true, force: true });
  removed.push(root);
  console.log(`\nRemoved: ${removed.join(", ")}`);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    cleanUp();
    process.exit(1);
  });
}

try {
  const total = performance.now();
  step(`create (--auth ${auth})`, process.execPath, [cli, "create", appName, "--auth", auth, "--json"]);
  const manifest: unknown = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  const devDependencies =
    typeof manifest === "object" &&
    manifest !== null &&
    "devDependencies" in manifest &&
    typeof manifest.devDependencies === "object" &&
    manifest.devDependencies !== null
      ? Object.keys(manifest.devDependencies)
      : [];
  const postgresImage = /image:\s*(postgres:\S+)/.exec(readFileSync(join(app, "compose.yaml"), "utf8"))?.[1];
  if (postgresImage === undefined) throw new Error("compose.yaml names no PostgreSQL image");

  const imagesBefore = new Set(
    run("docker", ["image", "ls", "--format", "{{.Repository}}:{{.Tag}}"]).stdout.split("\n").filter(Boolean),
  );
  step(`create build container (memory cap ${buildMemory})`, "docker", [
    "buildx",
    "create",
    "--name",
    names.builder,
    "--driver",
    "docker-container",
    "--driver-opt",
    `memory=${buildMemory}`,
    "--driver-opt",
    `memory-swap=${buildMemory}`,
    "--bootstrap",
  ]);
  created.builder = true;
  const builderImage = run("docker", [
    "inspect",
    "--format",
    "{{.Config.Image}}",
    `buildx_buildkit_${names.builder}0`,
  ]).stdout.trim();
  if (builderImage !== "" && !imagesBefore.has(builderImage)) created.pulled.push(builderImage);

  created.image = true;
  step("build the image (no database, no variables)", "docker", [
    "buildx",
    "build",
    "--builder",
    names.builder,
    "--load",
    "--tag",
    names.image,
    app,
  ]);
  const size = Number(run("docker", ["image", "inspect", "--format", "{{.Size}}", names.image]).stdout.trim());
  console.log(`    image size: ${(size / 1_000_000).toFixed(0)} MB`);

  const user = run("docker", ["run", "--rm", "--memory", "128m", names.image, "id", "-u"]).stdout.trim();
  check(user !== "" && user !== "0", "the image runs as a non-root user", `uid ${user}`);
  const leaked = run("docker", [
    "run",
    "--rm",
    "--memory",
    "128m",
    names.image,
    "sh",
    "-c",
    'for name in "$@"; do if [ -e "node_modules/$name" ]; then echo "$name"; fi; done',
    "sh",
    ...devDependencies,
  ]).stdout.trim();
  check(
    devDependencies.length > 0 && leaked === "",
    `none of the ${devDependencies.length} devDependencies is in the image`,
    leaked,
  );
  const migrations = readdirSync(join(app, "drizzle")).filter((file) => file.endsWith(".sql")).length;
  const inImage = run("docker", ["run", "--rm", "--memory", "128m", names.image, "ls", "drizzle"]).stdout;
  check(
    inImage.split("\n").filter((file) => file.endsWith(".sql")).length === migrations && migrations > 0,
    `the image contains the ${migrations} migration(s) in drizzle/`,
  );

  step("create network", "docker", ["network", "create", names.network]);
  created.network = true;
  if (!imageExists(postgresImage)) created.pulled.push(postgresImage);
  const password = randomBytes(12).toString("hex");
  created.containers.add(names.database);
  step(`start throwaway ${postgresImage} (no published port)`, "docker", [
    "run",
    "--detach",
    "--name",
    names.database,
    "--network",
    names.network,
    "--memory",
    "256m",
    "--env",
    "POSTGRES_USER=app",
    "--env",
    `POSTGRES_PASSWORD=${password}`,
    "--env",
    "POSTGRES_DB=app",
    postgresImage,
  ]);
  const databaseDeadline = Date.now() + 60_000;
  while (
    run("docker", ["exec", names.database, "pg_isready", "--host", "127.0.0.1", "--username", "app", "--dbname", "app"])
      .status !== 0
  ) {
    if (Date.now() > databaseDeadline) throw new Error("PostgreSQL did not become ready within 60s");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const databaseUrl = `postgres://app:${password}@${names.database}:5432/app`;

  const migrated = task("pnpm db:migrate from the image", { DATABASE_URL: databaseUrl }, ["pnpm", "db:migrate"]);
  check(migrated.includes("Migrations applied."), "the migration runs from the image, in its own container");
  const again = task("pnpm db:migrate again", { DATABASE_URL: databaseUrl }, ["pnpm", "db:migrate"]);
  check(again.includes("Migrations applied."), "running the migration again is safe");

  // A port other than the default, to prove the server reads PORT.
  const port = "8080";
  const appEnv: Record<string, string> = { DATABASE_URL: databaseUrl, PORT: port };
  if (auth === "better-auth") appEnv["BETTER_AUTH_SECRET"] = randomBytes(32).toString("hex");
  created.containers.add(names.app);
  const startedAt = performance.now();
  step("start the app from the image", "docker", [
    "run",
    "--detach",
    "--name",
    names.app,
    "--network",
    names.network,
    "--memory",
    "512m",
    ...Object.entries(appEnv).flatMap(([key, value]) => ["--env", `${key}=${value}`]),
    "--publish",
    `127.0.0.1::${port}`,
    names.image,
  ]);
  const published = run("docker", ["port", names.app, `${port}/tcp`]).stdout.split("\n")[0]?.trim() ?? "";
  const base = `http://${published}`;
  try {
    await waitFor(`${base}/api/health`, 60_000);
    timings.push(["container start until /api/health answers", (performance.now() - startedAt) / 1000]);

    const health = await fetch(`${base}/api/health`);
    check(health.status === 200, `GET /api/health answers 200 (server listening on PORT=${port})`);
    const ready = await fetch(`${base}/api/ready`);
    check(ready.status === 200, "GET /api/ready answers 200 with the database up");
    const page = await fetch(`${base}/en`);
    check(page.status === 200, "GET /en renders the page");

    if (auth === "none") {
      check((await catalogueSize(base)) === 0, "nothing seeds the production database on its own");
      task("pnpm db:seed from the image", { DATABASE_URL: databaseUrl }, ["pnpm", "db:seed"]);
    }
    check(true, await firstUse(auth, base));

    step("stop the database", "docker", ["stop", names.database]);
    const down = await fetch(`${base}/api/ready`);
    check(down.status === 503, "GET /api/ready answers 503 with the database down");
    const stillUp = await fetch(`${base}/api/health`);
    check(stillUp.status === 200, "GET /api/health still answers 200 (it never touches the database)");
  } catch (error) {
    console.error(`--- app container output\n${run("docker", ["logs", names.app]).stdout}---`);
    throw error;
  }

  const stopStartedAt = performance.now();
  step("stop the app (SIGTERM)", "docker", ["stop", names.app]);
  const stopSeconds = (performance.now() - stopStartedAt) / 1000;
  check(stopSeconds < 9, "the server stops on SIGTERM without waiting for the kill timeout");

  timings.push(["TOTAL", (performance.now() - total) / 1000]);
  console.log(`\nVerified for --auth ${auth}:`);
  for (const fact of verified) console.log(`  - ${fact}`);
  console.log(`  image size: ${(size / 1_000_000).toFixed(0)} MB (docker image inspect)`);
  console.log("\nTimings");
  for (const [label, seconds] of timings) console.log(`  ${seconds.toFixed(1).padStart(6)}s  ${label}`);
} finally {
  cleanUp();
}
