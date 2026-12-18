import { describe, expect, test } from "vitest";
import { isSameOrigin } from "@/lib/http/origin";

describe("isSameOrigin", () => {
  test("accepts a request from the app's own origin", () => {
    expect(isSameOrigin(new Headers({ origin: "https://app.example", host: "app.example" }))).toBe(true);
  });

  test("uses the forwarded host behind a proxy", () => {
    const headers = new Headers({
      origin: "https://app.example",
      host: "internal:3000",
      "x-forwarded-host": "app.example",
    });
    expect(isSameOrigin(headers)).toBe(true);
  });

  test("refuses another origin", () => {
    expect(isSameOrigin(new Headers({ origin: "https://evil.example", host: "app.example" }))).toBe(false);
  });

  test("refuses a request with no origin", () => {
    expect(isSameOrigin(new Headers({ host: "app.example" }))).toBe(false);
  });

  test("refuses a malformed origin", () => {
    expect(isSameOrigin(new Headers({ origin: "null", host: "app.example" }))).toBe(false);
  });
});
