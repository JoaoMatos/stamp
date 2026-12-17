import { expect, test } from "vitest";
import { createSessionToken, hashSessionToken, isSessionToken } from "@/lib/identity/token";

test("tokens are random, 256 bits long and cookie-safe", () => {
  const first = createSessionToken();
  const second = createSessionToken();
  expect(first).not.toBe(second);
  expect(Buffer.from(first, "base64url")).toHaveLength(32);
  expect(isSessionToken(first)).toBe(true);
});

test("the stored hash does not reveal the token", () => {
  const token = createSessionToken();
  const hash = hashSessionToken(token);
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(hash).not.toContain(token);
  expect(hashSessionToken(token)).toBe(hash);
});

test("values that cannot be tokens are refused before any lookup", () => {
  expect(isSessionToken("")).toBe(false);
  expect(isSessionToken("short")).toBe(false);
  expect(isSessionToken(`${createSessionToken()}x`)).toBe(false);
  expect(isSessionToken("'; drop table sessions; --".padEnd(43, "x"))).toBe(false);
});
