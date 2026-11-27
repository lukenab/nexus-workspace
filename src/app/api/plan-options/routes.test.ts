import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { PATCH as patchTask } from "@/app/api/tasks/[id]/route";
import { POST as importTasks } from "@/app/api/tasks/import/route";
import { GET as tasksGet, POST as tasksPost } from "@/app/api/tasks/route";
import { GET, PUT } from "@/app/api/plan-options/route";
import { getSettings, saveSettings } from "@/db/repos/settings";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "oa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "ob@example.com", name: "B" });
  EMAIL[A] = "oa@example.com";
  EMAIL[B] = "ob@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "oa@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/plan-options", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();
const save = async (who: string, body: unknown) => {
  as(who);
  return PUT(req("PUT", body));
};
const read = async (who: string) => {
  as(who);
  return (await json(await GET(req("GET")))).options as { status: { id: string; name: string; color: string; group: string }[]; prio: { id: string; name: string; color: string }[] };
};
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe("the statuses and priorities a person adds", () => {
  it("answers 401 without a session, 503 without a database and 403 for a change from another site", async () => {
    as(null);
    expect((await GET(req("GET"))).status).toBe(401);
    expect((await PUT(req("PUT", { status: [], prio: [] }))).status).toBe(401);
    as(A);
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await PUT(req("PUT", { status: [], prio: [] }, undefined, { origin: "https://evil.example" }))).status).toBe(403);
  });
  it("starts with nothing added, saves what the person made as a whole, and replaces it on the next save", async () => {
    expect(await read(A)).toEqual({ status: [], prio: [] });
    const review = { id: uuid(), name: "Đang review", color: "purple", group: "doing" };
    const approved = { id: uuid(), name: "Đã duyệt", color: "green", group: "done" };
    const urgent = { id: uuid(), name: "Khẩn cấp", color: "red" };
    expect((await save(A, { status: [review, approved], prio: [urgent] })).status).toBe(200);
    expect(await read(A)).toEqual({ status: [review, approved], prio: [urgent] });
    await save(A, { status: [approved], prio: [] });
    expect(await read(A)).toEqual({ status: [approved], prio: [] });
  });
  it("trims names, and keeps every other person's own", async () => {
    await save(A, { status: [{ id: uuid(), name: "  Chờ phản hồi  ", color: "yellow", group: "todo" }], prio: [] });
    expect((await read(A)).status[0].name).toBe("Chờ phản hồi");
    expect(await read(B)).toEqual({ status: [], prio: [] });
  });
  it("refuses what does not fit, naming the field", async () => {
    as(A);
    const field = async (body: unknown) => Object.keys((await json(await PUT(req("PUT", body)))).error?.fields ?? {}).map((k) => k.split(".")[0]);
    const one = (over: Record<string, unknown>) => ({ status: [{ id: uuid(), name: "Mới", color: "blue", group: "todo", ...over }], prio: [] });
    expect(await field(one({ name: "   " }))).toContain("status");
    expect(await field(one({ name: "x".repeat(31) }))).toContain("status");
    expect(await field(one({ color: "magenta" }))).toContain("status");
    expect(await field(one({ group: "blocked" }))).toContain("status");
    expect(await field(one({ id: "s1" }))).toContain("status");
    expect(await field({ status: [], prio: [{ id: uuid(), name: "Cao", color: "red" }] })).toContain("prio"); // a built-in name
    expect(await field(one({ name: "xong" }))).toContain("status"); // a built-in name, ignoring case
    const twice = { status: [{ id: uuid(), name: "Chờ", color: "blue", group: "todo" }, { id: uuid(), name: "CHỜ", color: "red", group: "doing" }], prio: [] };
    expect(await field(twice)).toContain("status");
    const sameId = uuid();
    expect(await field({ status: [], prio: [{ id: sameId, name: "A", color: "red" }, { id: sameId, name: "B", color: "red" }] })).toContain("prio");
    expect(await field({ status: Array.from({ length: 31 }, (_, i) => ({ id: uuid(), name: `Mục ${i}`, color: "blue", group: "todo" })), prio: [] })).toContain("status");
    expect(await field({ status: [] })).toContain("prio");
    expect(await read(A)).toBeTruthy();
  });
  it("is kept apart from the other settings: saving one does not touch the other", async () => {
    await saveSettings(t.db, A, { tz: "Asia/Tokyo", quote: "giữ nguyên" });
    await save(A, { status: [{ id: uuid(), name: "Mới thêm", color: "pink", group: "todo" }], prio: [] });
    expect(await getSettings(t.db, A)).toMatchObject({ tz: "Asia/Tokyo", quote: "giữ nguyên" });
    await saveSettings(t.db, A, { tz: "Asia/Bangkok" });
    expect((await read(A)).status.map((s) => s.name)).toEqual(["Mới thêm"]);
  });
});

describe("a task that uses one", () => {
  const make = async (who: string, body: Record<string, unknown> = {}) => {
    as(who);
    const res = await tasksPost(req("POST", { title: "Việc", ...body }, "https://nexus.test/api/tasks"));
    expect(res.status, JSON.stringify(body)).toBe(201);
    return (await json(res)).task as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  };
  it("keeps the key of its status (with the group it counts as) and its priority, and none by default", async () => {
    expect(await make(A)).toMatchObject({ status: "todo", statusKey: null, prio: "mid", prioKey: null });
    const status = uuid();
    const prio = uuid();
    expect(await make(A, { status: "done", statusKey: status, prioKey: prio })).toMatchObject({ status: "done", statusKey: status, prio: "mid", prioKey: prio });
  });
  it("changes a key, and clears it with null, like any other field", async () => {
    const task = await make(A);
    const key = uuid();
    as(A);
    const set = await patchTask(req("PATCH", { statusKey: key, status: "doing", updatedAt: task.updatedAt }, "https://nexus.test/api/tasks"), ctx(task.id));
    expect((await json(set)).task).toMatchObject({ status: "doing", statusKey: key });
    as(A);
    const cleared = await patchTask(req("PATCH", { statusKey: null, status: "todo" }, "https://nexus.test/api/tasks"), ctx(task.id));
    expect((await json(cleared)).task).toMatchObject({ status: "todo", statusKey: null });
  });
  it("refuses a key that is not a uuid", async () => {
    as(A);
    expect((await tasksPost(req("POST", { title: "x", statusKey: "doing-2" }, "https://nexus.test/api/tasks"))).status).toBe(422);
    expect((await tasksPost(req("POST", { title: "x", prioKey: 5 }, "https://nexus.test/api/tasks"))).status).toBe(422);
  });
  it("comes with the task when the owner imports, and is listed with it", async () => {
    const key = uuid();
    as(A);
    const res = await importTasks(
      req("POST", { tasks: [{ localId: "t1", title: "Nhập có khóa", subjectId: null, status: "done", prio: "mid", date: "", time: "", note: "", star: false, subs: [], statusKey: key }] }, "https://nexus.test/api/tasks/import"),
    );
    expect(res.status).toBe(200);
    as(A);
    const listed = (await json(await tasksGet(req("GET", undefined, "https://nexus.test/api/tasks?scope=all&limit=100")))).items as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(listed.find((x) => x.title === "Nhập có khóa")).toMatchObject({ status: "done", statusKey: key, prioKey: null });
  });
});
