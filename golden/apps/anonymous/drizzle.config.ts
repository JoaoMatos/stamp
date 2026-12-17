import { defineConfig } from "drizzle-kit";

// Used only to create migration files: `pnpm db:generate`.
// Applying them is `pnpm db:migrate`, which does not need drizzle-kit.
export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./drizzle",
});
