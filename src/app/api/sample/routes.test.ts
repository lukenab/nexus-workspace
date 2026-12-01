import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE, GET } from "@/app/api/sample/route";
import { registerSignIn } from "@/db/sign-in";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await registerSignIn(t.db, { email: "sra@example.com", name: "A" });
  B = await registerSignIn(t.db, { email: "srb@example.com", name: "B" });
  EMAIL[A] = "sra@example.com";
  EMAIL[B] = "srb@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, headers: Record<string, string> = {}) => new Request("https://nexus.test/api/sample", { method, headers: { host: "nexus.test", ...headers } });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("GET /api/sample", () => {
  it("says a new person still has sample data", async () => {
    const res = await GET(req("GET"));
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ has: true });
  });
  it("needs a signed-in person", async () => {
    as(null);
    expect((await GET(req("GET"))).status).toBe(401);
  });
  it("is 503 where there is no database", async () => {
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
  });
});

describe("DELETE /api/sample", () => {
  it("removes the sample data of the caller only", async () => {
    const res = await DELETE(req("DELETE"));
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ ok: true, removed: 8 });
    expect(await json(await GET(req("GET")))).toEqual({ has: false });
    as(B);
    expect(await json(await GET(req("GET")))).toEqual({ has: true });
  });
  it("answers ok with nothing removed the second time", async () => {
    expect(await json(await DELETE(req("DELETE")))).toEqual({ ok: true, removed: 0 });
  });
  it("is refused from another site, and without a session", async () => {
    as(B);
    expect((await DELETE(req("DELETE", { origin: "https://evil.example" }))).status).toBe(403);
    expect(await json(await GET(req("GET")))).toEqual({ has: true });
    as(null);
    expect((await DELETE(req("DELETE"))).status).toBe(401);
  });
});
