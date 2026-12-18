import { z } from "zod";
import { type Item, itemSchema } from "./schema";

/** Why a request failed, as a key of the `errors` messages. */
export type ItemsError = "invalid_input" | "not_found" | "unexpected";

export type ItemsResult<T> = { ok: true; value: T } | { ok: false; error: ItemsError };

const itemResponse = z.object({ item: itemSchema });
const problemResponse = z.object({ error: z.object({ code: z.string() }) });

async function send(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<Response | null> {
  try {
    return await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return null;
  }
}

async function errorFrom(response: Response | null): Promise<ItemsError> {
  if (response === null) return "unexpected";
  const parsed = problemResponse.safeParse(await response.json().catch(() => null));
  const code = parsed.success ? parsed.data.error.code : undefined;
  return code === "invalid_input" || code === "not_found" ? code : "unexpected";
}

async function itemFrom(response: Response | null): Promise<ItemsResult<Item>> {
  if (response?.ok) {
    const parsed = itemResponse.safeParse(await response.json().catch(() => null));
    if (parsed.success) return { ok: true, value: parsed.data.item };
  }
  return { ok: false, error: await errorFrom(response) };
}

export async function createItem(title: string): Promise<ItemsResult<Item>> {
  return itemFrom(await send("/api/items", "POST", { title }));
}

export async function updateItem(id: string, patch: { title?: string; done?: boolean }): Promise<ItemsResult<Item>> {
  return itemFrom(await send(`/api/items/${id}`, "PATCH", patch));
}

export async function deleteItem(id: string): Promise<ItemsResult<null>> {
  const response = await send(`/api/items/${id}`, "DELETE");
  return response?.ok ? { ok: true, value: null } : { ok: false, error: await errorFrom(response) };
}
