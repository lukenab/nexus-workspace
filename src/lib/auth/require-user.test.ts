import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
vi.mock("@/auth", () => ({ auth }));

import { NotFoundError } from "@/db/errors";
import { UnauthorizedError, requireUser, toErrorResponse } from "@/lib/auth/require-user";

const ID = "11111111-2222-4333-8444-555555555555";

beforeEach(() => auth.mockReset());

describe("requireUser", () => {
  it("returns the id from the session", async () => {
    auth.mockResolvedValue({ user: { id: ID, email: "a@x.com" } });
    expect(await requireUser()).toEqual({ userId: ID });
  });
  it("is a 401 without a session, without an id, or with something that is not a uuid", async () => {
    for (const session of [null, {}, { user: {} }, { user: { email: "a@x.com" } }, { user: { id: "1; drop table users" } }]) {
      auth.mockResolvedValue(session);
      await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
    }
  });
});

describe("toErrorResponse", () => {
  it("answers 401 and 404, and rethrows anything else", async () => {
    expect(toErrorResponse(new UnauthorizedError()).status).toBe(401);
    const missing = toErrorResponse(new NotFoundError());
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "not_found" });
    expect(() => toErrorResponse(new Error("boom"))).toThrow("boom");
  });
});
