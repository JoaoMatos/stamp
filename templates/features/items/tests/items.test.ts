import { describe, expect, test } from "vitest";
import { createItemSchema, TITLE_MAX_LENGTH, updateItemSchema } from "@/lib/items/schema";

describe("createItemSchema", () => {
  test("trims the title", () => {
    expect(createItemSchema.parse({ title: "  Buy milk  " })).toEqual({ title: "Buy milk" });
  });

  test("refuses an empty or blank title", () => {
    expect(createItemSchema.safeParse({ title: "" }).success).toBe(false);
    expect(createItemSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  test("accepts the longest title and refuses one character more", () => {
    expect(createItemSchema.safeParse({ title: "a".repeat(TITLE_MAX_LENGTH) }).success).toBe(true);
    expect(createItemSchema.safeParse({ title: "a".repeat(TITLE_MAX_LENGTH + 1) }).success).toBe(false);
  });

  test("refuses a missing or non-text title", () => {
    expect(createItemSchema.safeParse({}).success).toBe(false);
    expect(createItemSchema.safeParse({ title: 42 }).success).toBe(false);
    expect(createItemSchema.safeParse(undefined).success).toBe(false);
  });

  test("drops fields the client must not set", () => {
    expect(createItemSchema.parse({ title: "x", ownerId: "someone-else", done: true })).toEqual({ title: "x" });
  });
});

describe("updateItemSchema", () => {
  test("accepts a title, a state, or both", () => {
    expect(updateItemSchema.safeParse({ done: true }).success).toBe(true);
    expect(updateItemSchema.safeParse({ title: "New" }).success).toBe(true);
    expect(updateItemSchema.safeParse({ title: "New", done: false }).success).toBe(true);
  });

  test("refuses a change that changes nothing", () => {
    expect(updateItemSchema.safeParse({}).success).toBe(false);
  });

  test("refuses invalid values", () => {
    expect(updateItemSchema.safeParse({ done: "yes" }).success).toBe(false);
    expect(updateItemSchema.safeParse({ title: " " }).success).toBe(false);
  });
});
