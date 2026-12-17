import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { items } from "@/db/schema";
import type { OwnerId } from "@/lib/identity";
import type { CreateItemInput, Item, UpdateItemInput } from "./schema";

// Every query below filters by owner. An item that belongs to someone else
// behaves exactly like an item that does not exist.

const columns = {
  id: items.id,
  title: items.title,
  done: items.done,
  createdAt: items.createdAt,
  updatedAt: items.updatedAt,
};

type Row = { id: string; title: string; done: boolean; createdAt: Date; updatedAt: Date };

function toItem(row: Row): Item {
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

export async function listItems(owner: OwnerId): Promise<Item[]> {
  const rows = await db()
    .select(columns)
    .from(items)
    .where(eq(items.ownerId, owner))
    .orderBy(asc(items.createdAt), asc(items.id));
  return rows.map(toItem);
}

export async function createItem(owner: OwnerId, input: CreateItemInput): Promise<Item> {
  const [row] = await db().insert(items).values({ ownerId: owner, title: input.title }).returning(columns);
  if (row === undefined) throw new Error("The item was not created");
  return toItem(row);
}

export async function updateItem(owner: OwnerId, id: string, patch: UpdateItemInput): Promise<Item | null> {
  const [row] = await db()
    .update(items)
    .set({ ...patch, updatedAt: sql`now()` })
    .where(and(eq(items.id, id), eq(items.ownerId, owner)))
    .returning(columns);
  return row === undefined ? null : toItem(row);
}

export async function deleteItem(owner: OwnerId, id: string): Promise<boolean> {
  const deleted = await db()
    .delete(items)
    .where(and(eq(items.id, id), eq(items.ownerId, owner)))
    .returning({ id: items.id });
  return deleted.length > 0;
}
