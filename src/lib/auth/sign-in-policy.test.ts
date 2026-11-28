import { describe, expect, it } from "vitest";
import { canSignIn, isOwnerEmail } from "@/lib/auth/sign-in-policy";

describe("who may sign in", () => {
  it("anybody with an address Google has verified, nobody else needs to be on a list", () => {
    expect(canSignIn({ email: "stranger@example.com", verified: true })).toBe(true);
    expect(canSignIn({ email: "Owner@Example.com ", verified: true })).toBe(true);
  });
  it("never an address Google has not verified, or no address at all", () => {
    expect(canSignIn({ email: "a@example.com", verified: false })).toBe(false);
    expect(canSignIn({ email: "a@example.com", verified: undefined })).toBe(false);
    expect(canSignIn({ email: "a@example.com", verified: null })).toBe(false);
    expect(canSignIn({ email: null, verified: true })).toBe(false);
    expect(canSignIn({ email: "  ", verified: true })).toBe(false);
  });
});

describe("the owner of the project", () => {
  it("is whoever OWNER_EMAIL names, whatever the case", () => {
    expect(isOwnerEmail("OWNER@example.com ", { OWNER_EMAIL: "Owner@Example.com" })).toBe(true);
    expect(isOwnerEmail("someone@example.com", { OWNER_EMAIL: "Owner@Example.com" })).toBe(false);
  });
  it("is nobody when OWNER_EMAIL is empty, and does not turn an empty address into the owner", () => {
    expect(isOwnerEmail("", { OWNER_EMAIL: "" })).toBe(false);
    expect(isOwnerEmail("a@b.com", {})).toBe(false);
    expect(isOwnerEmail(null, { OWNER_EMAIL: "" })).toBe(false);
  });
});
