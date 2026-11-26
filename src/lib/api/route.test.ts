import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id?: string; email?: string } } }));
const reported = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("@/lib/observability", () => ({ captureError: (...args: unknown[]) => void reported.calls.push(args) }));

import { RATE_LIMITS } from "@/config/api";
import { NotFoundError } from "@/db/errors";
import { ApiError } from "@/lib/api/errors";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { apiRoute } from "@/lib/api/route";

const USER = "0b8f3c0e-6f0a-4d5b-9f43-1b2c3d4e5f60";
const OWNER = "7c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const req = (init: { method?: string; headers?: Record<string, string> } = {}) =>
  new Request("https://nexus.test/api/things", { method: init.method ?? "GET", headers: { host: "nexus.test", ...init.headers } });
const body = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  session.value = { user: { id: USER, email: "me@example.com" } };
  reported.calls = [];
  process.env.OWNER_EMAIL = "owner@example.com";
});

describe("apiRoute", () => {
  it("answers 401 without a session and never runs the handler", async () => {
    session.value = null;
    const handler = vi.fn();
    const res = await apiRoute(req(), {}, handler);
    expect(res.status).toBe(401);
    expect((await body(res)).error.code).toBe("unauthorized");
    expect(handler).not.toHaveBeenCalled();
  });
  it("answers 401 when the session has no person id (the database was not set up when they signed in)", async () => {
    session.value = { user: { email: "me@example.com" } };
    expect((await apiRoute(req(), {}, async () => ({}))).status).toBe(401);
  });
  it("hands the person's id from the session to the handler, and sends its data as JSON, never cached", async () => {
    const res = await apiRoute(req(), {}, async ({ userId }) => ({ userId, items: [] }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-RateLimit-Limit")).toBe(String(RATE_LIMITS.crud.max));
    expect(await res.json()).toEqual({ userId: USER, items: [] });
  });
  it("never takes the person from the request", async () => {
    const res = await apiRoute(req({ headers: { "x-user-id": OWNER } }), {}, async ({ userId }) => ({ userId }));
    expect((await body(res)).userId).toBe(USER);
  });
  it("lets a handler return its own Response", async () => {
    const res = await apiRoute(req(), {}, async () => new Response(null, { status: 204 }));
    expect(res.status).toBe(204);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
  it("refuses a change that comes from another site, but not a read, and not a change without an Origin", async () => {
    const handler = vi.fn(async () => ({ ok: true }));
    expect((await apiRoute(req({ method: "POST", headers: { origin: "https://evil.example" } }), { mutates: true }, handler)).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
    expect((await apiRoute(req({ method: "POST", headers: { origin: "https://nexus.test" } }), { mutates: true }, handler)).status).toBe(200);
    expect((await apiRoute(req({ method: "POST" }), { mutates: true }, handler)).status).toBe(200);
    expect((await apiRoute(req({ headers: { origin: "https://evil.example" } }), {}, handler)).status).toBe(200);
  });
  it("answers 429 with Retry-After once a person is over the limit, and only that person", async () => {
    for (let i = 0; i < RATE_LIMITS.crud.max; i++) expect((await apiRoute(req(), {}, async () => ({}))).status).toBe(200);
    const refused = await apiRoute(req(), {}, async () => ({}));
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await body(refused)).error.code).toBe("rate_limited");
    session.value = { user: { id: OWNER, email: "someone@example.com" } };
    expect((await apiRoute(req(), {}, async () => ({}))).status).toBe(200);
  });
  it("counts a public route per address, with its own bucket", async () => {
    const call = (ip: string) => apiRoute(req({ headers: { "x-forwarded-for": ip } }), { public: true }, async () => ({ hi: true }));
    session.value = null; // no session needed
    for (let i = 0; i < RATE_LIMITS.public.max; i++) expect((await call("9.9.9.9")).status).toBe(200);
    expect((await call("9.9.9.9")).status).toBe(429);
    expect((await call("8.8.8.8")).status).toBe(200);
  });
  it("lets only the owner into an owner route", async () => {
    expect((await apiRoute(req(), { owner: true }, async () => ({}))).status).toBe(403);
    session.value = { user: { id: OWNER, email: "Owner@Example.com" } };
    expect((await apiRoute(req(), { owner: true }, async () => ({ admin: true }))).status).toBe(200);
    session.value = null;
    expect((await apiRoute(req(), { owner: true }, async () => ({}))).status).toBe(401);
  });
  it("turns the errors of the layers below into the one error shape", async () => {
    const run = (e: unknown) =>
      apiRoute(req(), {}, async () => {
        throw e;
      });
    expect((await run(new NotFoundError("task"))).status).toBe(404);
    const conflict = await run(new ApiError("conflict"));
    expect(conflict.status).toBe(409);
    expect((await body(conflict)).error).toEqual({ code: "conflict", message: expect.any(String) });
    expect(reported.calls).toHaveLength(0); // expected errors are not reported
  });
  it("reports an unexpected error without detail to the person, and tells Sentry where", async () => {
    const res = await apiRoute(req({ method: "PATCH" }), {}, async () => {
      throw new Error('duplicate key value violates unique constraint "plan_tasks_pkey"');
    });
    expect(res.status).toBe(500);
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain("plan_tasks");
    expect(text).not.toContain("duplicate");
    expect(reported.calls).toHaveLength(1);
    expect(reported.calls[0][1]).toEqual({ where: "PATCH /api/things" });
  });
});
