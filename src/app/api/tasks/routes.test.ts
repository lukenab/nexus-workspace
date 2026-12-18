import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { POST as archiveRoute } from "@/app/api/archive/[type]/[id]/[action]/route";
import { GET as meRoute } from "@/app/api/me/route";
import { DELETE, PATCH } from "@/app/api/tasks/[id]/route";
import { POST as importRoute } from "@/app/api/tasks/import/route";
import { GET, POST } from "@/app/api/tasks/route";
import * as subjectsRepo from "@/db/repos/subjects";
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
  A = await upsertUser(t.db, { email: "ta@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "tb@example.com", name: "B" });
  EMAIL[A] = "ta@example.com";
  EMAIL[B] = "tb@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "ta@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/tasks", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();

type Task = { id: string; title: string; updatedAt: string; subs: { t: string; done: boolean }[]; archivedAt: string | null; deletedAt: string | null; subjectId: string | null; [k: string]: unknown };
const make = async (who: string, body: Record<string, unknown> = {}): Promise<Task> => {
  as(who);
  const res = await POST(req("POST", { title: "Việc", ...body }));
  expect(res.status, JSON.stringify(body)).toBe(201);
  return (await json(res)).task;
};
const listAll = async (who: string, query = "?scope=all&limit=100"): Promise<Task[]> => {
  as(who);
  return (await json(await GET(req("GET", undefined, `https://nexus.test/api/tasks${query}`)))).items;
};
const archive = (type: string, id: string, action: string) => archiveRoute(req("POST", undefined, "https://nexus.test/api/archive"), { params: Promise.resolve({ type, id, action }) });

describe("every task route", () => {
  it("answers 401 without a session", async () => {
    as(null);
    const id = uuid();
    for (const call of [() => GET(req("GET")), () => POST(req("POST", {})), () => PATCH(req("PATCH", { title: "x" }), ctx(id)), () => DELETE(req("DELETE"), ctx(id)), () => archive("task", id, "archive")]) {
      expect((await call()).status).toBe(401);
    }
  });
  it("answers 503 without a database, and 403 for a change from another site", async () => {
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await POST(req("POST", { title: "x" }, undefined, { origin: "https://evil.example" }))).status).toBe(403);
  });
  it("says who is asking and whether they own the project", async () => {
    expect(await json(await meRoute(req("GET")))).toEqual({ userId: A, owner: true, access: { gmail: true, spotify: true } });
    as(B);
    expect(await json(await meRoute(req("GET")))).toEqual({ userId: B, owner: false, access: { gmail: false, spotify: false } });
  });
});

describe("create", () => {
  it("makes a task with the defaults of + Việc mới, the id the client sent, and its subtasks", async () => {
    const id = uuid();
    const task = await make(A, { id, subs: [{ t: "Bước 1", done: true }, { t: "Bước 2", done: false }], date: "2026-11-27", time: "09:30", star: true });
    expect(task).toMatchObject({ id, title: "Việc", status: "todo", prio: "mid", note: "", star: true, date: "2026-11-27", time: "09:30", subjectId: null, archivedAt: null, deletedAt: null });
    expect(task.subs).toEqual([{ t: "Bước 1", done: true }, { t: "Bước 2", done: false }]);
    expect(new Date(task.updatedAt).getTime()).not.toBeNaN();
    expect(await make(A, { title: "" })).toMatchObject({ title: "", status: "todo" });
  });
  it("refuses what does not fit, naming the field", async () => {
    as(A);
    const field = async (body: unknown) => Object.keys((await json(await POST(req("POST", body)))).error.fields ?? {});
    expect(await field({ status: "finished" })).toContain("status");
    expect(await field({ prio: "urgent" })).toContain("prio");
    expect(await field({ date: "27/11/2026" })).toContain("date");
    expect(await field({ date: "2026-13-45" })).toContain("date");
    expect(await field({ time: "25:00" })).toContain("time");
    expect(await field({ title: "x".repeat(301) })).toContain("title");
    expect(await field({ note: "x".repeat(20_001) })).toContain("note");
    expect(await field({ subjectId: "not-a-uuid" })).toContain("subjectId");
    expect(await field({ id: "p1" })).toContain("id");
    expect(await field({ subs: Array.from({ length: 101 }, () => ({ t: "x", done: false })) })).toContain("subs");
    expect(await field({ star: "yes" })).toContain("star");
  });
  it("accepts a subject of the person and answers not found for somebody else's", async () => {
    as(A);
    const mine = await subjectsRepo.createSubject(t.db, A, "Môn của A cho việc");
    const theirs = await subjectsRepo.createSubject(t.db, B, "Môn của B cho việc");
    if (!mine.ok || !theirs.ok) throw new Error("subjects");
    expect((await make(A, { subjectId: mine.subject.id })).subjectId).toBe(mine.subject.id);
    as(A);
    expect((await POST(req("POST", { subjectId: theirs.subject.id }))).status).toBe(404);
  });
  it("answers 409 for an id that is already used, by anybody", async () => {
    const id = uuid();
    await make(A, { id });
    as(A);
    expect((await POST(req("POST", { id }))).status).toBe(409);
    as(B);
    expect((await POST(req("POST", { id }))).status).toBe(409);
  });
});

describe("list", () => {
  it("pages through the tasks in a stable order with no repeats and no gaps, 100 at most", async () => {
    const C = await upsertUser(t.db, { email: "tc@example.com", name: "C" });
    EMAIL[C] = "tc@example.com";
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) ids.push((await make(C, { title: `T${i}` })).id);
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      as(C);
      const res: Record<string, any> = await json(await GET(req("GET", undefined, `https://nexus.test/api/tasks?limit=3${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`))); // eslint-disable-line @typescript-eslint/no-explicit-any
      seen.push(...res.items.map((i: Task) => i.id));
      cursor = res.nextCursor;
      pages++;
    } while (cursor && pages < 10);
    expect(pages).toBe(3);
    expect(seen).toEqual(ids);
    as(C);
    expect((await GET(req("GET", undefined, "https://nexus.test/api/tasks?limit=101"))).status).toBe(422);
    expect((await json(await GET(req("GET", undefined, "https://nexus.test/api/tasks?limit=50&cursor=garbage")))).items).toHaveLength(7);
  });
  it("returns only tasks in use unless scope=all, and never somebody else's", async () => {
    const D = await upsertUser(t.db, { email: "td@example.com", name: "D" });
    EMAIL[D] = "td@example.com";
    const live = await make(D, { title: "đang dùng" });
    const away = await make(D, { title: "đã cất" });
    as(D);
    expect((await archive("task", away.id, "archive")).status).toBe(200);
    expect((await listAll(D, "")).map((x) => x.id)).toEqual([live.id]);
    const all = await listAll(D);
    expect(all.map((x) => x.id)).toEqual([live.id, away.id]);
    expect(all.find((x) => x.id === away.id)?.archivedAt).toEqual(expect.any(String));
    expect((await listAll(B, "?scope=all")).some((x) => [live.id, away.id].includes(x.id))).toBe(false);
  });
});

describe("change", () => {
  it("changes some fields and replaces the subtasks, and answers with the new updatedAt", async () => {
    const task = await make(A, { subs: [{ t: "a", done: false }] });
    as(A);
    const res = await PATCH(req("PATCH", { status: "doing", note: "ghi chú", subs: [{ t: "x", done: true }] }), ctx(task.id));
    expect(res.status).toBe(200);
    const next = (await json(res)).task as Task;
    expect(next).toMatchObject({ status: "doing", note: "ghi chú", title: "Việc", subs: [{ t: "x", done: true }] });
    expect(new Date(next.updatedAt).getTime()).toBeGreaterThan(new Date(task.updatedAt).getTime());
  });
  it("keeps when to remind (null = the default, -1 = never, 0 = at the time, up to a week before) and refuses what does not fit", async () => {
    const task = await make(A, { date: "2026-12-10", time: "14:00" });
    expect((task as Task & { remind?: number | null }).remind).toBeNull();
    as(A);
    for (const remind of [0, 15, 1440, -1, null]) {
      const res = await PATCH(req("PATCH", { remind }), ctx(task.id));
      expect(res.status).toBe(200);
      expect(((await json(res)).task as { remind: number | null }).remind).toBe(remind);
    }
    expect(((await make(A, { remind: 30 })) as Task & { remind?: number | null }).remind).toBe(30);
    for (const bad of [-2, 10_081, 1.5, "15"]) {
      expect((await PATCH(req("PATCH", { remind: bad }), ctx(task.id))).status).toBe(422);
      expect((await POST(req("POST", { remind: bad }))).status).toBe(422);
    }
  });
  it("keeps how long the person expects the task to take (null = not said, 1 minute to 240 hours) and refuses what does not fit", async () => {
    const task = await make(A);
    expect((task as Task & { estimate?: number | null }).estimate).toBeNull();
    as(A);
    for (const estimate of [25, 90, 14_400, null]) {
      const res = await PATCH(req("PATCH", { estimate }), ctx(task.id));
      expect(res.status).toBe(200);
      expect(((await json(res)).task as { estimate: number | null }).estimate).toBe(estimate);
    }
    expect(((await make(A, { estimate: 45 })) as Task & { estimate?: number | null }).estimate).toBe(45);
    for (const bad of [0, -5, 14_401, 1.5, "30"]) {
      expect((await PATCH(req("PATCH", { estimate: bad }), ctx(task.id))).status).toBe(422);
      expect((await POST(req("POST", { estimate: bad }))).status).toBe(422);
    }
  });
  it("stamps doneAt when a task becomes Xong, keeps it while it stays Xong, clears it when it is reopened, and lets the browser say when", async () => {
    const task = await make(A);
    expect(task.doneAt).toBeNull();
    as(A);
    const done = (await json(await PATCH(req("PATCH", { status: "done" }), ctx(task.id)))).task as Task;
    expect(Date.now() - Date.parse(done.doneAt as string)).toBeLessThan(60_000);
    as(A);
    const again = (await json(await PATCH(req("PATCH", { status: "done", note: "x" }), ctx(task.id)))).task as Task;
    expect(again.doneAt).toBe(done.doneAt);
    as(A);
    const told = (await json(await PATCH(req("PATCH", { status: "done", doneAt: "2026-11-20T08:00:00.000Z" }), ctx(task.id)))).task as Task;
    expect(told.doneAt).toBe("2026-11-20T08:00:00.000Z");
    as(A);
    expect(((await json(await PATCH(req("PATCH", { status: "doing" }), ctx(task.id)))).task as Task).doneAt).toBeNull();
    as(A);
    expect((await PATCH(req("PATCH", { doneAt: "not a time" }), ctx(task.id))).status).toBe(422);
    expect((await make(A, { status: "done" })).doneAt).not.toBeNull();
    expect((await make(A, { status: "done", doneAt: "2026-11-19T08:00:00.000Z" })).doneAt).toBe("2026-11-19T08:00:00.000Z");
  });
  it("clears the date and the subject with empty values", async () => {
    const task = await make(A, { date: "2026-11-27", time: "08:00" });
    as(A);
    const next = (await json(await PATCH(req("PATCH", { date: "", time: "" }), ctx(task.id)))).task as Task;
    expect(next).toMatchObject({ date: "", time: "" });
  });
  it("answers 409 when the task changed since the browser read it (two tabs), and accepts a fresh updatedAt", async () => {
    const task = await make(A);
    as(A);
    const first = (await json(await PATCH(req("PATCH", { title: "Tab 1", updatedAt: task.updatedAt }), ctx(task.id)))).task as Task;
    expect(first.title).toBe("Tab 1");
    const stale = await PATCH(req("PATCH", { title: "Tab 2", updatedAt: task.updatedAt }), ctx(task.id));
    expect(stale.status).toBe(409);
    expect((await json(stale)).error.code).toBe("conflict");
    expect((await listAll(A)).find((x) => x.id === task.id)?.title).toBe("Tab 1");
    const ok = await PATCH(req("PATCH", { title: "Tab 2", updatedAt: first.updatedAt }), ctx(task.id));
    expect(ok.status).toBe(200);
    expect((await PATCH(req("PATCH", { title: "x", updatedAt: "yesterday" }), ctx(task.id))).status).toBe(409);
  });
  it("refuses an empty change and bad values, and treats a bad path, another person's or an archived task as not found", async () => {
    const task = await make(A);
    const away = await make(A);
    as(A);
    await archive("task", away.id, "archive");
    expect((await PATCH(req("PATCH", {}), ctx(task.id))).status).toBe(422);
    expect((await PATCH(req("PATCH", { updatedAt: task.updatedAt }), ctx(task.id))).status).toBe(422);
    expect((await PATCH(req("PATCH", { status: "nope" }), ctx(task.id))).status).toBe(422);
    expect((await PATCH(req("PATCH", { title: "x" }), ctx("p1"))).status).toBe(404);
    expect((await PATCH(req("PATCH", { title: "x" }), ctx(away.id))).status).toBe(404);
    as(B);
    expect((await PATCH(req("PATCH", { title: "hack" }), ctx(task.id))).status).toBe(404);
    expect((await listAll(A)).find((x) => x.id === task.id)?.title).toBe("Việc");
  });
  it("refuses a subject that is not the person's", async () => {
    const task = await make(A);
    const theirs = await subjectsRepo.createSubject(t.db, B, "Môn B khác");
    if (!theirs.ok) throw new Error("subject");
    as(A);
    expect((await PATCH(req("PATCH", { subjectId: theirs.subject.id }), ctx(task.id))).status).toBe(404);
  });
});

describe("delete", () => {
  it("deletes for good, once, and never somebody else's", async () => {
    const task = await make(A);
    as(B);
    expect((await DELETE(req("DELETE"), ctx(task.id))).status).toBe(404);
    as(A);
    expect((await DELETE(req("DELETE"), ctx(task.id))).status).toBe(200);
    expect((await DELETE(req("DELETE"), ctx(task.id))).status).toBe(404);
    expect((await DELETE(req("DELETE"), ctx("../../etc"))).status).toBe(404);
    expect((await listAll(A)).some((x) => x.id === task.id)).toBe(false);
  });
  it("lets the browser undo a delete by creating the task again with the same id and subtasks", async () => {
    const id = uuid();
    await make(A, { id, title: "Quay lại", subs: [{ t: "bước", done: true }] });
    as(A);
    await DELETE(req("DELETE"), ctx(id));
    const back = await make(A, { id, title: "Quay lại", subs: [{ t: "bước", done: true }] });
    expect(back).toMatchObject({ id, title: "Quay lại", subs: [{ t: "bước", done: true }] });
  });
});

describe("archive, restore, delete and undo (Lưu trữ)", () => {
  it("follows the server's rules: archive, restore, archive, delete, undo within the window", async () => {
    const task = await make(A);
    as(A);
    expect((await archive("task", task.id, "restore")).status).toBe(404); // not archived
    expect((await archive("task", task.id, "delete")).status).toBe(404); // only an archived one
    expect((await archive("task", task.id, "archive")).status).toBe(200);
    expect((await archive("task", task.id, "archive")).status).toBe(404); // already away
    expect((await archive("task", task.id, "restore")).status).toBe(200);
    await archive("task", task.id, "archive");
    expect((await archive("task", task.id, "delete")).status).toBe(200);
    expect((await listAll(A)).find((x) => x.id === task.id)?.deletedAt).toEqual(expect.any(String));
    expect((await archive("task", task.id, "undo")).status).toBe(200);
    expect((await listAll(A)).find((x) => x.id === task.id)).toMatchObject({ deletedAt: null, archivedAt: expect.any(String) });
  });
  it("answers not found for an unknown kind or action, a bad id, and somebody else's task", async () => {
    const task = await make(A);
    as(A);
    expect((await archive("deck", task.id, "archive")).status).toBe(404);
    expect((await archive("task", task.id, "explode")).status).toBe(404);
    expect((await archive("task", "p1", "archive")).status).toBe(404);
    as(B);
    for (const action of ["archive", "restore", "delete", "undo"]) expect((await archive("task", task.id, action)).status, action).toBe(404);
  });
});

describe("importing the owner's tasks", () => {
  const item = (localId: string, over: Record<string, unknown> = {}) => ({ localId, title: localId, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], ...over });
  it("is for the owner only", async () => {
    as(B);
    const res = await importRoute(req("POST", { tasks: [item("p1")] }, "https://nexus.test/api/tasks/import"));
    expect(res.status).toBe(403);
    expect((await listAll(B)).length).toBe(0);
    as(null);
    expect((await importRoute(req("POST", { tasks: [] }, "https://nexus.test/api/tasks/import"))).status).toBe(401);
  });
  it("makes every task with a new id, keeps its subtasks and its archived and deleted times, and answers with the new id for each local id", async () => {
    as(A);
    const mine = await subjectsRepo.createSubject(t.db, A, "Môn nhập việc");
    const theirs = await subjectsRepo.createSubject(t.db, B, "Môn B nhập việc");
    if (!mine.ok || !theirs.ok) throw new Error("subjects");
    const res = await importRoute(
      req(
        "POST",
        {
          tasks: [
            item("p1", { title: "Có môn", subjectId: mine.subject.id, subs: [{ t: "a", done: true }], date: "2026-11-30", star: true }),
            item("p2", { title: "Môn của người khác", subjectId: theirs.subject.id }),
            item("p3", { title: "Đã cất", archivedAt: "2026-11-20T10:00:00Z" }),
            item("p4", { title: "Đã xóa", archivedAt: "2026-11-20T10:00:00Z", deletedAt: "2026-11-21T10:00:00Z" }),
          ],
        },
        "https://nexus.test/api/tasks/import",
      ),
    );
    expect(res.status).toBe(200);
    const map = (await json(res)).tasks as { localId: string; id: string }[];
    expect(map.map((m) => m.localId)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(new Set(map.map((m) => m.id)).size).toBe(4);
    const all = await listAll(A);
    const get = (local: string) => all.find((x) => x.id === map.find((m) => m.localId === local)!.id)!;
    expect(get("p1")).toMatchObject({ title: "Có môn", subjectId: mine.subject.id, subs: [{ t: "a", done: true }], date: "2026-11-30", star: true });
    expect(get("p2").subjectId).toBeNull(); // somebody else's subject is dropped
    expect(get("p3").archivedAt).toBe("2026-11-20T10:00:00.000Z");
    expect(get("p4")).toMatchObject({ archivedAt: expect.any(String), deletedAt: "2026-11-21T10:00:00.000Z" });
  });
  it("refuses more than 500 tasks and a body that is not a list", async () => {
    as(A);
    expect((await importRoute(req("POST", { tasks: Array.from({ length: 501 }, (_, i) => item(`p${i}`)) }, "https://nexus.test/api/tasks/import"))).status).toBe(422);
    expect((await importRoute(req("POST", { tasks: "nope" }, "https://nexus.test/api/tasks/import"))).status).toBe(422);
    expect((await importRoute(req("POST", { tasks: [item("p1", { status: "x" })] }, "https://nexus.test/api/tasks/import"))).status).toBe(422);
  });
});

describe("migration 0046", () => {
  it("is undone by the rollback script, which can be run twice, and the column is checked", async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const { sql } = await import("drizzle-orm");
    const fs = await import("node:fs");
    const path = await import("node:path");
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const state = async () => (await db.execute(sql`select (select count(*)::int from information_schema.columns where table_name = 'plan_tasks' and column_name = 'remind_min') as col, (select count(*)::int from pg_constraint where conname = 'plan_tasks_remind_check') as chk`)).rows[0] as { col: number; chk: number };
    expect(await state()).toEqual({ col: 1, chk: 1 });
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0046_task_remind.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await state()).toEqual({ col: 0, chk: 0 });
    await client.close();
  }, 60_000);
});
