import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET, PUT } from "@/app/api/focus/route";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};
const today = new Date().toISOString().slice(0, 10);

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "fa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "fb@example.com", name: "B" });
  EMAIL[A] = "fa@example.com";
  EMAIL[B] = "fb@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("https://nexus.test/api/focus", { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const put = (who: string, body: unknown) => {
  as(who);
  return PUT(req("PUT", body));
};
const entries = async (who: string) => {
  as(who);
  return (await json(await GET(req("GET")))).entries as { day: string; minutes: number }[];
};

describe("minutes of focus", () => {
  it("answers 401 without a session, 503 without a database and 403 for a change from another site", async () => {
    as(null);
    expect((await GET(req("GET"))).status).toBe(401);
    expect((await PUT(req("PUT", { day: today, minutes: 5 }))).status).toBe(401);
    as(A);
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await PUT(req("PUT", { day: today, minutes: 5 }, { origin: "https://evil.example" }))).status).toBe(403);
  });
  it("starts empty, sets a day, replaces it, and removes it with 0", async () => {
    expect(await entries(A)).toEqual([]);
    expect((await put(A, { day: today, minutes: 25 })).status).toBe(200);
    expect(await entries(A)).toEqual([{ day: today, minutes: 25 }]);
    await put(A, { day: today, minutes: 75 });
    expect(await entries(A)).toEqual([{ day: today, minutes: 75 }]);
    await put(A, { day: today, minutes: 0 });
    expect(await entries(A)).toEqual([]);
  });
  it("lists the days oldest first and keeps every person's own", async () => {
    await put(A, { day: today, minutes: 30 });
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await put(A, { day: yesterday, minutes: 50 });
    expect((await entries(A)).map((e) => e.day)).toEqual([yesterday, today]);
    expect(await entries(B)).toEqual([]);
    await put(B, { day: today, minutes: 10 });
    expect((await entries(A)).find((e) => e.day === today)?.minutes).toBe(30);
  });
  it("refuses minutes that do not fit and a day that is not a date", async () => {
    expect((await put(A, { day: today, minutes: -1 })).status).toBe(422);
    expect((await put(A, { day: today, minutes: 1441 })).status).toBe(422);
    expect((await put(A, { day: today, minutes: 1.5 })).status).toBe(422);
    expect((await put(A, { day: "27/11/2026", minutes: 5 })).status).toBe(422);
    expect((await put(A, { day: "2026-02-30", minutes: 5 })).status).toBe(404);
    expect((await put(A, {})).status).toBe(422);
  });
});
