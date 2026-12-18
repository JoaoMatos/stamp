import { describe, expect, test } from "vitest";
import { NAME_MAX_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, signInSchema, signUpSchema } from "@/lib/auth/rules";

const valid = { name: "Ana", email: "ana@example.com", password: "a".repeat(PASSWORD_MIN_LENGTH) };

describe("signUpSchema", () => {
  test("accepts a name, an email and a password of the shortest length", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  test("trims the name and the email, and leaves the password as typed", () => {
    const parsed = signUpSchema.parse({ name: "  Ana  ", email: " ana@example.com ", password: "  spaces count  " });
    expect(parsed).toEqual({ name: "Ana", email: "ana@example.com", password: "  spaces count  " });
  });

  test("refuses a password one character too short or too long", () => {
    expect(signUpSchema.safeParse({ ...valid, password: "a".repeat(PASSWORD_MIN_LENGTH - 1) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, password: "a".repeat(PASSWORD_MAX_LENGTH) }).success).toBe(true);
    expect(signUpSchema.safeParse({ ...valid, password: "a".repeat(PASSWORD_MAX_LENGTH + 1) }).success).toBe(false);
  });

  test("refuses a blank or oversized name", () => {
    expect(signUpSchema.safeParse({ ...valid, name: "   " }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, name: "a".repeat(NAME_MAX_LENGTH + 1) }).success).toBe(false);
  });

  test("refuses something that is not an email", () => {
    expect(signUpSchema.safeParse({ ...valid, email: "ana" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, email: "" }).success).toBe(false);
  });
});

describe("signInSchema", () => {
  test("accepts any password that is not empty, so old accounts keep working if the minimum grows", () => {
    expect(signInSchema.safeParse({ email: "ana@example.com", password: "x" }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "ana@example.com", password: "" }).success).toBe(false);
  });

  test("drops fields it does not know", () => {
    expect(signInSchema.parse({ email: "ana@example.com", password: "x", role: "admin" })).toEqual({
      email: "ana@example.com",
      password: "x",
    });
  });
});
