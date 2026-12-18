import "server-only";
import { z } from "zod";

const schema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  // An empty value means "not set", so a blank line in a host's settings is not an error.
  BETTER_AUTH_URL: z.preprocess((value) => (value === "" ? undefined : value), z.url({ protocol: /^https?$/ }).optional()),
});

type AuthEnv = z.infer<typeof schema>;

let cached: AuthEnv | undefined;

/** Sign-in configuration, validated on first use so `pnpm build` needs none of it. */
export function authEnv(): AuthEnv {
  if (cached === undefined) {
    const result = schema.safeParse(process.env);
    if (!result.success) {
      const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
      // Names only: values are secrets.
      throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
    }
    cached = result.data;
  }
  return cached;
}
