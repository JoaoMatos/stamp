import { readJsonBody } from "@/lib/http/body";
import { json, problem } from "@/lib/http/responses";
import { route } from "@/lib/http/route";
import { getOwner } from "@/lib/identity";
import { createItem, listItems } from "@/lib/items/repository";
import { createItemSchema } from "@/lib/items/schema";

export const GET = route(async () => {
  const owner = await getOwner();
  if (owner === null) return problem("unauthorized", 401);
  return json({ items: await listItems(owner) });
});

export const POST = route(async (request) => {
  const owner = await getOwner();
  if (owner === null) return problem("unauthorized", 401);

  const input = createItemSchema.safeParse(await readJsonBody(request));
  if (!input.success) return problem("invalid_input", 400);
  return json({ item: await createItem(owner, input.data) }, 201);
});
