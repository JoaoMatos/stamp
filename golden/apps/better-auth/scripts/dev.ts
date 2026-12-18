/**
 * Start the development server on the port that `pnpm setup:local` chose.
 * Next.js cannot read PORT from .env.local itself, because it opens the port
 * before it loads that file.
 */
import { spawn } from "node:child_process";
import { LOCAL_ENV_FILE, readEnvFile } from "./lib/env-file.ts";
import { findFreePort } from "./lib/ports.ts";

const wanted = Number(process.env["PORT"] ?? readEnvFile(LOCAL_ENV_FILE)["PORT"] ?? 3000);
const port = (await findFreePort(wanted)) ?? wanted;
if (port !== wanted) {
  console.log(`Port ${wanted} is in use, so this run uses ${port}.`);
}

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--port", String(port)], {
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.kill(signal));
}

server.on("exit", (code) => process.exit(code ?? 0));
