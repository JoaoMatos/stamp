import { readJsonBody } from "@/lib/http/body";
import { json, noContent, problem } from "@/lib/http/responses";
import { route } from "@/lib/http/route";
import { getOwner } from "@/lib/identity";
import { deleteItem, updateItem } from "@/lib/items/repository";
import { itemIdSchema, updateItemSchema } from "@/lib/items/schema";

type Context = RouteContext<"/api/items/[id]">;

export const PATCH = route<Context>(async (request, context) => {
  const owner = await getOwner();
  if (owner === null) return problem("unauthorized", 401);

  const id = itemIdSchema.safeParse((await context.params).id);
  if (!id.success) return problem("not_found", 404);

  const patch = updateItemSchema.safeParse(await readJsonBody(request));
  if (!patch.success) return problem("invalid_input", 400);

  const item = await updateItem(owner, id.data, patch.data);
  return item === null ? problem("not_found", 404) : json({ item });
});

export const DELETE = route<Context>(async (_request, context) => {
  const owner = await getOwner();
  if (owner === null) return problem("unauthorized", 401);

  const id = itemIdSchema.safeParse((await context.params).id);
  if (!id.success) return problem("not_found", 404);

  return (await deleteItem(owner, id.data)) ? noContent() : problem("not_found", 404);
});
