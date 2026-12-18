import { z } from "zod";

/** An entry as the page and the API show it. */
export const entrySchema = z.object({
  slug: z.string(),
  name: z.string(),
  summary: z.string(),
});

export type Entry = z.infer<typeof entrySchema>;
