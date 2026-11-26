import { describe, expect, it } from "vitest";
import { z } from "zod";
import { InvalidError, NotFoundError } from "@/db/errors";
import { ApiError, errorResponse, toApiError } from "@/lib/api/errors";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/errors";

describe("API errors", () => {
  it("maps what the layers throw to one code and status each", () => {
    expect(toApiError(new UnauthorizedError())).toMatchObject({ code: "unauthorized", status: 401 });
    expect(toApiError(new ForbiddenError())).toMatchObject({ code: "forbidden", status: 403 });
    expect(toApiError(new NotFoundError("task"))).toMatchObject({ code: "not_found", status: 404 });
    expect(toApiError(new ApiError("conflict"))).toMatchObject({ code: "conflict", status: 409 });
    expect(toApiError(new InvalidError("tz", "Múi giờ không hợp lệ."))).toMatchObject({ code: "validation", status: 422, fields: { tz: "Múi giờ không hợp lệ." } });
  });
  it("turns a failed schema into 422 with a message per field", () => {
    const result = z.object({ title: z.string().min(1), nested: z.object({ n: z.number() }) }).safeParse({ title: "", nested: { n: "x" } });
    if (result.success) throw new Error("should fail");
    const e = toApiError(result.error);
    expect(e).toMatchObject({ code: "validation", status: 422 });
    expect(Object.keys(e.fields ?? {}).sort()).toEqual(["nested.n", "title"]);
  });
  it("tells nothing about an unknown error", () => {
    const e = toApiError(new Error('relation "plan_tasks" does not exist at /srv/app/secret.js'));
    expect(e).toMatchObject({ code: "internal", status: 500, message: "Có lỗi xảy ra. Hãy thử lại sau." });
    expect(JSON.stringify(e)).not.toContain("plan_tasks");
    expect(toApiError("a string")).toMatchObject({ code: "internal" });
  });
  it("answers in the one shape, never cached, with Retry-After for a rate limit", async () => {
    const res = errorResponse(new ApiError("rate_limited", undefined, undefined, 12));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("12");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: { code: "rate_limited", message: "Bạn thao tác quá nhanh. Hãy thử lại sau ít giây." } });
    const withFields = await errorResponse(new ApiError("validation", "x", { a: "b" })).json();
    expect(withFields).toEqual({ error: { code: "validation", message: "x", fields: { a: "b" } } });
  });
  it("has a Vietnamese message for every code", () => {
    for (const code of ["bad_request", "unauthorized", "forbidden", "not_found", "conflict", "validation", "rate_limited", "unavailable", "internal"] as const) {
      expect(new ApiError(code).message).toMatch(/[.]$/);
    }
  });
});
