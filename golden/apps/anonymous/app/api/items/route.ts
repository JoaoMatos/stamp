import { readJsonBody } from "@/lib/http/body";
import { json, problem } from "@/lib/http/responses";
import { route } from "@/lib/http/route";
import { getOrCreateOwner, getOwner } from "@/lib/identity";
import { createItem, listItems } from "@/lib/items/repository";
import { createItemSchema } from "@/lib/items/schema";

export const GET = route(async () => {
  const owner = await getOwner();
  return json({ items: owner === null ? [] : await listItems(owner) });
});

export const POST = route(async (request) => {
  // Validate first: an invalid request must not start a session.
  const input = createItemSchema.safeParse(await readJsonBody(request));
  if (!input.success) return problem("invalid_input", 400);

  const owner = await getOrCreateOwner();
  return json({ item: await createItem(owner, input.data) }, 201);
});
