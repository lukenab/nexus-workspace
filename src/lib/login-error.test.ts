import { describe, expect, it } from "vitest";
import { LOGIN_ERROR_DENIED, LOGIN_ERROR_GENERIC, loginErrorMessage } from "@/lib/login-error";

describe("loginErrorMessage", () => {
  it("is null without an error", () => {
    expect(loginErrorMessage(undefined)).toBeNull();
    expect(loginErrorMessage("")).toBeNull();
  });
  it("explains a denied account", () => {
    expect(loginErrorMessage("AccessDenied")).toBe(LOGIN_ERROR_DENIED);
  });
  it("uses one generic sentence for every other code", () => {
    expect(loginErrorMessage("Configuration")).toBe(LOGIN_ERROR_GENERIC);
    expect(loginErrorMessage("OAuthCallbackError")).toBe(LOGIN_ERROR_GENERIC);
  });
});
