import { describe, expect, it } from "vitest";
import { z } from "zod";
import { BODY_MAX_BYTES } from "@/config/api";
import { assertFresh } from "@/lib/api/concurrency";
import { ApiError } from "@/lib/api/errors";
import { pageQuery, parseBody, parseId, parseQuery } from "@/lib/api/schemas";

const post = (body: string, headers: Record<string, string> = {}) => new Request("https://x/api", { method: "POST", body, headers });

describe("reading a request", () => {
  it("parses a JSON body against a schema", async () => {
    expect(await parseBody(post('{"title":"a"}'), z.object({ title: z.string() }))).toEqual({ title: "a" });
  });
  it("answers 400 for a body that is not JSON or is too big, and 422 for one that does not fit", async () => {
    await expect(parseBody(post("{not json"), z.object({}))).rejects.toMatchObject({ code: "bad_request" });
    await expect(parseBody(post("x".repeat(BODY_MAX_BYTES + 10)), z.string())).rejects.toMatchObject({ code: "bad_request" });
    await expect(parseBody(post("{}", { "content-length": String(BODY_MAX_BYTES + 1) }), z.object({}))).rejects.toMatchObject({ code: "bad_request" });
    await expect(parseBody(post('{"title":5}'), z.object({ title: z.string() }))).rejects.toMatchObject({ name: "ZodError" });
  });
  it("treats an empty body as an empty object", async () => {
    expect(await parseBody(post(""), z.object({}))).toEqual({});
  });
  it("pages: 50 by default, at most 100, cursor optional", () => {
    const q = (s: string) => parseQuery(new Request("https://x/api" + s), pageQuery);
    expect(q("")).toEqual({ limit: 50 });
    expect(q("?limit=20&cursor=abc")).toEqual({ limit: 20, cursor: "abc" });
    expect(() => q("?limit=101")).toThrow();
    expect(() => q("?limit=0")).toThrow();
    expect(() => q("?limit=abc")).toThrow();
    expect(() => q("?cursor=" + "x".repeat(300))).toThrow();
  });
  it("takes only a uuid as an id; anything else is not found", () => {
    expect(parseId("0b8f3c0e-6f0a-4d5b-9f43-1b2c3d4e5f60")).toBe("0b8f3c0e-6f0a-4d5b-9f43-1b2c3d4e5f60");
    for (const bad of ["p1", "../../etc", "", "1; drop table users"]) expect(() => parseId(bad)).toThrow(ApiError);
  });
});

describe("two tabs editing the same thing", () => {
  it("passes when nothing was sent or the time matches", () => {
    expect(() => assertFresh(new Date("2026-11-26T10:00:00Z"), undefined)).not.toThrow();
    expect(() => assertFresh(new Date("2026-11-26T10:00:00Z"), "2026-11-26T10:00:00.000Z")).not.toThrow();
    expect(() => assertFresh("2026-11-26T10:00:00.000Z", "2026-11-26T10:00:00Z")).not.toThrow();
  });
  it("answers 409 when the row changed since the client saw it, or the time is nonsense", () => {
    expect(() => assertFresh(new Date("2026-11-26T10:00:05Z"), "2026-11-26T10:00:00Z")).toThrow(expect.objectContaining({ code: "conflict", status: 409 }));
    expect(() => assertFresh(new Date("2026-11-26T10:00:00Z"), "yesterday")).toThrow(ApiError);
  });
});
