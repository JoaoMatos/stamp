/**
 * Railway configuration for this app: one service built from the
 * `Dockerfile`, with its own PostgreSQL. Read by the Railway CLI
 * (`railway config plan`, `railway config apply`), never by the app.
 *
 * Configured, not validated in production. See docs/deploy/railway.md.
 */
import { defineRailway, postgres, project, service } from "railway/iac";

/**
 * This file manages only the resources it declares, so applying it never
 * deletes anything else in the Railway environment.
 */
export const partial = "__STAMP_APP_NAME__";

export default defineRailway((ctx) => {
  const database = postgres("postgres");

  const app = service("__STAMP_APP_NAME__", {
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    // Runs in a separate container from the new image, before it starts. If
    // it fails, the new version is not deployed.
    preDeploy: "pnpm db:migrate",
    // The new version receives traffic only once this answers 200.
    healthcheck: "/api/ready",
  });

  return project(ctx.projectName ?? "__STAMP_APP_NAME__", {
    // Variables, secrets included, are set in Railway, not in this file.
    variables: { managed: false },
    resources: [app, database],
  });
});
