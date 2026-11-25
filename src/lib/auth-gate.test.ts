import { describe, expect, it } from "vitest";
import { authConfigured, gateDecision } from "@/lib/auth-gate";

const base = { configured: true, production: true };

describe("gateDecision", () => {
  it("sends signed-out visitors to /login and answers API calls with 401", () => {
    expect(gateDecision({ ...base, pathname: "/today", signedIn: false })).toBe("to-login");
    expect(gateDecision({ ...base, pathname: "/api/spotify/token", signedIn: false })).toBe("unauthorized");
  });
  it("lets signed-in visitors through but bounces them off /login", () => {
    expect(gateDecision({ ...base, pathname: "/plan", signedIn: true })).toBe("pass");
    expect(gateDecision({ ...base, pathname: "/login", signedIn: true })).toBe("to-home");
  });
  it("shows /login to signed-out visitors", () => {
    expect(gateDecision({ ...base, pathname: "/login", signedIn: false })).toBe("pass");
  });
  it("stays open in dev until the keys exist, and closed in production", () => {
    const off = { configured: false, signedIn: false };
    expect(gateDecision({ ...off, production: false, pathname: "/today" })).toBe("pass");
    expect(gateDecision({ ...off, production: true, pathname: "/today" })).toBe("to-login");
    expect(gateDecision({ ...off, production: true, pathname: "/login" })).toBe("pass");
  });
});

describe("authConfigured", () => {
  it("needs all three variables", () => {
    expect(authConfigured({ AUTH_SECRET: "s", AUTH_GOOGLE_ID: "i", AUTH_GOOGLE_SECRET: "x" })).toBe(true);
    expect(authConfigured({ AUTH_SECRET: "s", AUTH_GOOGLE_ID: "i" })).toBe(false);
    expect(authConfigured({})).toBe(false);
  });
});
