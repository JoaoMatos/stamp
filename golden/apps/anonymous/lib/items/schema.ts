import { z } from "zod";

export const TITLE_MAX_LENGTH = 120;

const title = z.string().trim().min(1).max(TITLE_MAX_LENGTH);

export const itemIdSchema = z.uuid();

export const createItemSchema = z.object({ title });

export const updateItemSchema = z
  .object({ title: title.optional(), done: z.boolean().optional() })
  .refine((patch) => patch.title !== undefined || patch.done !== undefined);

/** An item as the API returns it. The owner is never sent to the browser. */
export const itemSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  done: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Item = z.infer<typeof itemSchema>;
export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
