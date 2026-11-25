import { describe, expect, it } from "vitest";
import { isAllowedEmail, parseAllowlist } from "@/lib/auth-allowlist";

describe("parseAllowlist", () => {
  it("trims, lower-cases and drops empty entries", () => {
    expect(parseAllowlist(" A@x.com, ,b@Y.com,")).toEqual(["a@x.com", "b@y.com"]);
  });
  it("gives an empty list for a missing value", () => {
    expect(parseAllowlist(undefined)).toEqual([]);
    expect(parseAllowlist("")).toEqual([]);
  });
});

describe("isAllowedEmail", () => {
  const list = "me@gmail.com, friend@gmail.com";
  it("accepts listed addresses regardless of case or spaces", () => {
    expect(isAllowedEmail("ME@gmail.com", list)).toBe(true);
    expect(isAllowedEmail("  friend@gmail.com ", list)).toBe(true);
  });
  it("rejects anyone else", () => {
    expect(isAllowedEmail("stranger@gmail.com", list)).toBe(false);
    expect(isAllowedEmail("me@gmail.com.evil.com", list)).toBe(false);
  });
  it("rejects everybody when the list is empty or the email is missing", () => {
    expect(isAllowedEmail("me@gmail.com", "")).toBe(false);
    expect(isAllowedEmail("me@gmail.com", undefined)).toBe(false);
    expect(isAllowedEmail(undefined, list)).toBe(false);
    expect(isAllowedEmail("", ",")).toBe(false);
  });
});
