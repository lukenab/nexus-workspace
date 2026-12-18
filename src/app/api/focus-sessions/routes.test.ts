import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE } from "@/app/api/focus-sessions/[id]/route";
import { GET, POST } from "@/app/api/focus-sessions/route";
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
  A = await upsertUser(t.db, { email: "sa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "sb@example.com", name: "B" });
  EMAIL[A] = "sa@example.com";
  EMAIL[B] = "sb@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("https://nexus.test/api/focus-sessions", { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();
const mk = (over: Record<string, unknown> = {}) => ({ id: uuid(), taskId: null, title: "", subjectId: null, kind: "pomodoro", startedAt: new Date().toISOString(), seconds: 1500, day: today, ...over });
const post = (who: string, sessions: unknown[]) => {
  as(who);
  return POST(req("POST", { sessions }));
};
const list = async (who: string, query = "") => {
  as(who);
  const res = await GET(new Request(`https://nexus.test/api/focus-sessions${query}`, { headers: { host: "nexus.test" } }));
  return (await json(res)).sessions as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
};
const del = (who: string, id: string) => {
  as(who);
  return DELETE(req("DELETE"), { params: Promise.resolve({ id }) });
};

describe("stretches of focus", () => {
  it("answers 401 without a session, 503 without a database and 403 for a change from another site", async () => {
    as(null);
    expect((await GET(req("GET"))).status).toBe(401);
    expect((await POST(req("POST", { sessions: [mk()] }))).status).toBe(401);
    as(A);
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await POST(req("POST", { sessions: [mk()] }, { origin: "https://evil.example" }))).status).toBe(403);
  });
  it("adds sessions and lists them, oldest first, with the task they were for", async () => {
    const task = uuid();
    const early = mk({ startedAt: "2026-01-01T08:00:00.000Z", seconds: 600, day: today, taskId: task, title: "Viết báo cáo", kind: "manual" });
    const late = mk({ startedAt: "2026-01-01T09:00:00.000Z", seconds: 1500 });
    const res = await post(A, [late, early]);
    expect(res.status).toBe(200);
    expect((await json(res)).added).toBe(2);
    const got = await list(A);
    expect(got.map((s) => s.id)).toEqual([early.id, late.id]);
    expect(got[0]).toMatchObject({ taskId: task, title: "Viết báo cáo", kind: "manual", seconds: 600, day: today });
  });
  it("counts a batch sent twice once", async () => {
    const s = mk();
    expect((await json(await post(A, [s]))).added).toBe(1);
    expect((await json(await post(A, [s]))).added).toBe(0);
    expect((await list(A)).filter((x) => x.id === s.id)).toHaveLength(1);
  });
  it("keeps the record of a task that is not there: the title stays and the task id points to nothing", async () => {
    const s = mk({ taskId: uuid(), title: "Việc đã xóa" });
    await post(A, [s]);
    expect((await list(A)).find((x) => x.id === s.id)).toMatchObject({ title: "Việc đã xóa" });
  });
  it("shows each person only their own, and one cannot delete another's", async () => {
    const mine = mk();
    const theirs = mk();
    await post(A, [mine]);
    await post(B, [theirs]);
    expect((await list(A)).map((x) => x.id)).toContain(mine.id);
    expect((await list(A)).map((x) => x.id)).not.toContain(theirs.id);
    expect((await del(A, theirs.id)).status).toBe(404);
    expect((await list(B)).map((x) => x.id)).toContain(theirs.id);
    expect((await del(A, mine.id)).status).toBe(200);
    expect((await list(A)).map((x) => x.id)).not.toContain(mine.id);
    expect((await del(A, mine.id)).status).toBe(404);
  });
  it("refuses what cannot be a stretch of focus: no seconds, more than 4 hours, a day that is not a date, a kind that is not one, an empty or long batch", async () => {
    for (const bad of [mk({ seconds: 0 }), mk({ seconds: 14_401 }), mk({ day: "2026-02-30" }), mk({ kind: "other" }), mk({ id: "x" }), mk({ title: "x".repeat(201) })]) {
      expect((await post(A, [bad])).status).toBe(422);
    }
    expect((await post(A, [])).status).toBe(422);
    expect((await post(A, Array.from({ length: 51 }, () => mk()))).status).toBe(422);
  });
  it("lists only the last days asked for", async () => {
    const old = mk({ day: "2020-01-01", startedAt: "2020-01-01T08:00:00.000Z" });
    await post(A, [old]);
    expect((await list(A)).map((x) => x.id)).not.toContain(old.id);
    expect((await list(A, "?days=400")).map((x) => x.id)).not.toContain(old.id);
  });
});
