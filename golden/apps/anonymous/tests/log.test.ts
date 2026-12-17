import { expect, test } from "vitest";
import { describeError } from "@/lib/http/log";

test("an error is described by its kind and driver code, never by its message", () => {
  const cause = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), { code: "ECONNREFUSED" });
  const error = new Error("Failed query: select secret from users where email = 'a@b.c'", { cause });

  expect(describeError(error)).toEqual({ error: "Error", code: "ECONNREFUSED" });
  expect(JSON.stringify(describeError(error))).not.toContain("a@b.c");
});

test("an error without a code, or a thrown non-error, is still described", () => {
  expect(describeError(new TypeError("boom"))).toEqual({ error: "TypeError" });
  expect(describeError("boom")).toEqual({ error: "UnknownError" });
});
