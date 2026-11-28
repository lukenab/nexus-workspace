import { describe, expect, it, vi } from "vitest";
import { decideSignIn, isOwnerEmail, signupMode, type Lookup } from "@/lib/auth/sign-in-policy";

const listed: Lookup = async (email) => (email === "friend@example.com" ? { role: "member", gmailBeta: false, spotify: false } : null);
const ENV = { OWNER_EMAIL: "Owner@Example.com" };
const verified = (email: string | null | undefined) => ({ email, verified: true });

describe("who may sign in", () => {
  it("never lets in an address Google has not verified, or no address at all", async () => {
    expect(await decideSignIn({ email: "owner@example.com", verified: false }, ENV, listed)).toEqual({ allowed: false, reason: "unverified" });
    expect(await decideSignIn({ email: "owner@example.com", verified: undefined }, ENV, listed)).toMatchObject({ allowed: false });
    expect(await decideSignIn({ email: "owner@example.com", verified: null }, ENV, listed)).toMatchObject({ allowed: false });
    expect(await decideSignIn(verified(null), ENV, listed)).toMatchObject({ allowed: false });
    expect(await decideSignIn(verified("  "), { SIGNUP_MODE: "open" }, listed)).toMatchObject({ allowed: false });
  });
  it("always lets the owner in, whatever the case, even with an empty list", async () => {
    expect(await decideSignIn(verified("OWNER@example.com "), ENV, null)).toEqual({ allowed: true, reason: "owner" });
  });
  it("does not treat an empty OWNER_EMAIL as everybody", async () => {
    expect(isOwnerEmail("", { OWNER_EMAIL: "" })).toBe(false);
    expect(isOwnerEmail("a@b.com", {})).toBe(false);
    expect(await decideSignIn(verified("a@b.com"), { OWNER_EMAIL: "" }, listed)).toMatchObject({ allowed: false });
  });
  it("is invite only by default: only the guest list gets in", async () => {
    expect(signupMode({})).toBe("invite");
    expect(signupMode({ SIGNUP_MODE: "whatever" })).toBe("invite");
    expect(await decideSignIn(verified("friend@example.com"), ENV, listed)).toEqual({ allowed: true, reason: "listed" });
    expect(await decideSignIn(verified("Friend@Example.com"), ENV, listed)).toMatchObject({ allowed: true });
    expect(await decideSignIn(verified("stranger@example.com"), ENV, listed)).toEqual({ allowed: false, reason: "not-invited" });
  });
  it("lets anybody with a verified Google account in when SIGNUP_MODE=open", async () => {
    expect(signupMode({ SIGNUP_MODE: "open" })).toBe("open");
    expect(signupMode({ SIGNUP_MODE: " OPEN " })).toBe("open");
    expect(await decideSignIn(verified("stranger@example.com"), { SIGNUP_MODE: "open" }, listed)).toEqual({ allowed: true, reason: "open" });
  });
  it("still accepts the old ALLOWED_EMAILS variable, so a deployment that uses it is not locked out", async () => {
    const env = { ALLOWED_EMAILS: "a@example.com, B@example.com" };
    expect(await decideSignIn(verified("b@example.com"), env, null)).toEqual({ allowed: true, reason: "legacy-list" });
    expect(await decideSignIn(verified("c@example.com"), env, null)).toMatchObject({ allowed: false });
  });
  it("without a database only the owner and the old variable can get in", async () => {
    expect(await decideSignIn(verified("friend@example.com"), ENV, null)).toEqual({ allowed: false, reason: "not-invited" });
  });
  it("refuses when the guest list cannot be read, never allows", async () => {
    const broken = vi.fn(async () => {
      throw new Error("db down");
    });
    expect(await decideSignIn(verified("friend@example.com"), ENV, broken)).toEqual({ allowed: false, reason: "lookup-failed" });
    // but the owner does not depend on the list
    expect(await decideSignIn(verified("owner@example.com"), ENV, broken)).toMatchObject({ allowed: true });
    expect(broken).toHaveBeenCalledTimes(1);
  });
  it("does not ask the list when the answer is already known", async () => {
    const spy = vi.fn(listed);
    await decideSignIn(verified("owner@example.com"), ENV, spy);
    await decideSignIn(verified("x@example.com"), { SIGNUP_MODE: "open" }, spy);
    expect(spy).not.toHaveBeenCalled();
  });
});
