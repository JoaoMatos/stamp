import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/**
 * Server configuration, validated on first use rather than at import time,
 * so `pnpm build` works without a database or any variable set.
 */
export function env(): Env {
  if (cached === undefined) {
    const result = schema.safeParse(process.env);
    if (!result.success) {
      const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
      // Names only: values may be secrets.
      throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
    }
    cached = result.data;
  }
  return cached;
}
