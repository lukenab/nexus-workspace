import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET as purgeCron } from "@/app/api/cron/purge-deleted/route";
import { POST as completeRoute } from "@/app/api/task-files/[id]/complete/route";
import { DELETE as removeRoute } from "@/app/api/task-files/[id]/route";
import { GET as urlRoute } from "@/app/api/task-files/[id]/url/route";
import { GET, POST } from "@/app/api/task-files/route";
import { DELETE as deleteNoteRoute } from "@/app/api/notes/[id]/route";
import { POST as createNoteRoute } from "@/app/api/notes/route";
import { DELETE as deleteTaskRoute } from "@/app/api/tasks/[id]/route";
import { POST as createTaskRoute } from "@/app/api/tasks/route";
import { deleteAccount, exportAccount } from "@/db/repos/account";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { setObjectStoreForTests, type ObjectStore } from "@/lib/object-store";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};
const files = new Map<string, number>();
const removed: string[] = [];
const store: ObjectStore = {
  presignUpload: async (key, o) => `https://r2.test/put/${key}?size=${o.size}&type=${encodeURIComponent(o.contentType)}`,
  presignDownload: async (key, name) => `https://r2.test/get/${key}?name=${encodeURIComponent(name)}`,
  presignView: async (key) => `https://r2.test/view/${key}`,
  copy: async (from, to) => void (files.set(to, files.get(from) ?? 0)),
  head: async (key) => (files.has(key) ? { size: files.get(key)! } : null),
  remove: async (key) => void (files.delete(key), removed.push(key)),
};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "fa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "fb@example.com", name: "B" });
  EMAIL[A] = "fa@example.com";
  EMAIL[B] = "fb@example.com";
  setObjectStoreForTests(store);
}, 60_000);
afterAll(() => {
  setObjectStoreForTests(null);
  return t.close();
});
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "fa@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/task-files", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const makeTask = async (who: string) => {
  as(who);
  const res = await createTaskRoute(req("POST", { title: "Việc có tệp" }, "https://nexus.test/api/tasks"));
  expect(res.status).toBe(201);
  return (await json(res)).task.id as string;
};
const makeNote = async (who: string) => {
  as(who);
  const res = await createNoteRoute(req("POST", { title: "Ghi chú có tệp" }, "https://nexus.test/api/notes"));
  expect(res.status).toBe(201);
  return (await json(res)).note.id as string;
};
const start = (who: string, taskId: string, over: Record<string, unknown> = {}) => (as(who), POST(req("POST", { taskId, name: "bai-tap.pdf", size: 2048, type: "application/pdf", ...over })));
const keyOf = (ticket: { upload: { url: string } }): string => new URL(ticket.upload.url).pathname.replace("/put/", "");
/** The whole flow: ask, send the file (here: put it in the fake bucket), tell the server it arrived. */
const attach = async (who: string, taskId: string, over: Record<string, unknown> = {}, size = 2048) => {
  const res = await start(who, taskId, over);
  expect(res.status).toBe(201);
  const ticket = await json(res);
  files.set(keyOf(ticket as { upload: { url: string } }), size);
  const done = await completeRoute(req("POST", undefined, `https://nexus.test/api/task-files/${ticket.file.id}/complete`), ctx(ticket.file.id));
  expect(done.status).toBe(200);
  return (await json(done)).file as { id: string; taskId: string; name: string; ext: string; sizeBytes: number; status: string };
};

describe("attaching a file to a task", () => {
  it("answers 401 without a session, 503 without a database, and 403 for a change from another site", async () => {
    const task = await makeTask(A);
    as(null);
    expect((await GET(req("GET"))).status).toBe(401);
    expect((await POST(req("POST", { taskId: task, name: "a.pdf", size: 1 }))).status).toBe(401);
    as(A);
    expect((await POST(req("POST", { taskId: task, name: "a.pdf", size: 1 }, undefined, { origin: "https://evil.example" }))).status).toBe(403);
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
  });

  it("makes the row, answers with an address for the file, and lists it only once it arrived", async () => {
    const task = await makeTask(A);
    const res = await start(A, task, { name: "Báo cáo tuần 12.docx", size: 5000, type: "" });
    expect(res.status).toBe(201);
    const ticket = await json(res);
    expect(ticket.file).toMatchObject({ taskId: task, name: "Báo cáo tuần 12.docx", ext: "DOCX", sizeBytes: 5000, status: "uploading" });
    expect(ticket.upload.url).toContain(`/u/${A}/${ticket.file.id}/`);
    expect(ticket.upload).toMatchObject({ method: "PUT", headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } });
    expect((await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?taskId=${task}`)))).files).toEqual([]);
    files.set(keyOf(ticket as { upload: { url: string } }), 4999);
    const done = await json(await completeRoute(req("POST"), ctx(ticket.file.id)));
    expect(done.file).toMatchObject({ status: "ready", sizeBytes: 4999 }); // the size is the real one
    const listed = (await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?taskId=${task}`)))).files;
    expect(listed.map((f: { name: string }) => f.name)).toEqual(["Báo cáo tuần 12.docx"]);
  });

  it("accepts the types of documents and Excel, text and images; refuses the rest, a big file and an empty one", async () => {
    const task = await makeTask(A);
    for (const name of ["a.pdf", "b.PPTX", "c.xlsx", "d.txt", "e.png", "f.JPG", "g.webp"]) expect((await start(A, task, { name, type: "" })).status, name).toBe(201);
    for (const name of ["x.exe", "y.zip", "z", "w.html"]) expect((await start(A, task, { name })).status, name).toBe(422);
    expect((await start(A, task, { size: 21 * 1024 * 1024 })).status).toBe(422);
    expect((await start(A, task, { size: 0 })).status).toBe(422);
    expect((await start(A, task, { name: "   " })).status).toBe(422);
  });

  it("holds at most ten files a task, and an upload left unfinished does not count after fifteen minutes", async () => {
    const task = await makeTask(A);
    for (let i = 0; i < 10; i++) await attach(A, task, { name: `f${i}.pdf` });
    const full = await start(A, task, { name: "mot-nua.pdf" });
    expect(full.status).toBe(422);
    expect((await json(full)).error.message).toContain("tối đa 10");
    const other = await makeTask(A);
    expect((await start(A, other)).status).toBe(201); // each task has its own ten
    // a stale "uploading" row does not block the task
    const stale = await makeTask(A);
    const ticket = await json(await start(A, stale));
    await t.asOwner();
    await t.raw.execute(sql`update task_files set created_at = now() - interval '20 minutes' where id = ${ticket.file.id}`);
    await t.asApp();
    for (let i = 0; i < 9; i++) await attach(A, stale, { name: `s${i}.pdf` });
    expect((await start(A, stale)).status).toBe(201);
  });

  it("answers 404 for a task that is not the person's, and for a made-up one", async () => {
    const mine = await makeTask(A);
    expect((await start(B, mine)).status).toBe(404);
    expect((await start(A, crypto.randomUUID())).status).toBe(404);
  });

  it("removes the attachment when the file did not arrive, or is bigger than it said", async () => {
    const task = await makeTask(A);
    const missing = await json(await start(A, task));
    expect((await completeRoute(req("POST"), ctx(missing.file.id))).status).toBe(422);
    const big = await json(await start(A, task));
    files.set(keyOf(big as { upload: { url: string } }), 30 * 1024 * 1024);
    expect((await completeRoute(req("POST"), ctx(big.file.id))).status).toBe(422);
    expect(removed).toContain(keyOf(big as { upload: { url: string } }));
    expect((await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?taskId=${task}`)))).files).toEqual([]);
    expect((await completeRoute(req("POST"), ctx(missing.file.id))).status).toBe(404); // the row is gone
  });

  it("answers 503 while the file storage is not set up", async () => {
    const task = await makeTask(A);
    setObjectStoreForTests(null);
    const before = { id: process.env.R2_ACCOUNT_ID, bucket: process.env.R2_BUCKET };
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_BUCKET;
    try {
      const res = await start(A, task);
      expect(res.status).toBe(503);
      expect((await json(res)).error.message).toContain("tải tệp");
    } finally {
      setObjectStoreForTests(store);
      if (before.id) process.env.R2_ACCOUNT_ID = before.id;
      if (before.bucket) process.env.R2_BUCKET = before.bucket;
    }
  });
});

describe("opening and removing", () => {
  it("gives a signed address that saves the file under its own name, only for a ready file of the person", async () => {
    const task = await makeTask(A);
    const file = await attach(A, task, { name: "Đề cương.pdf" });
    const res = await urlRoute(req("GET"), ctx(file.id));
    expect(res.status).toBe(200);
    expect((await json(res)).url).toContain(encodeURIComponent("Đề cương.pdf"));
    as(B);
    expect((await urlRoute(req("GET"), ctx(file.id))).status).toBe(404);
    as(A);
    const pending = await json(await start(A, task));
    expect((await urlRoute(req("GET"), ctx(pending.file.id))).status).toBe(404);
    expect((await urlRoute(req("GET"), ctx("not-a-uuid"))).status).toBe(404);
  });

  it("removes the attachment and its file; somebody else's is 404", async () => {
    const task = await makeTask(A);
    const file = await attach(A, task);
    as(B);
    expect((await removeRoute(req("DELETE"), ctx(file.id))).status).toBe(404);
    as(A);
    expect((await removeRoute(req("DELETE"), ctx(file.id))).status).toBe(200);
    expect(removed.some((k) => k.includes(file.id))).toBe(true);
    expect((await removeRoute(req("DELETE"), ctx(file.id))).status).toBe(404);
    expect((await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?taskId=${task}`)))).files).toEqual([]);
  });

  it("lists only the person's own files, and the files of a task go when the task is deleted (the files in the bucket too)", async () => {
    const taskA = await makeTask(A);
    const taskB = await makeTask(B);
    const fa = await attach(A, taskA);
    await attach(B, taskB);
    as(A);
    expect((await json(await GET(req("GET")))).files.map((f: { id: string }) => f.id)).toContain(fa.id);
    expect((await json(await GET(req("GET")))).files.every((f: { taskId: string }) => f.taskId !== taskB)).toBe(true);
    removed.length = 0;
    expect((await deleteTaskRoute(req("DELETE", undefined, `https://nexus.test/api/tasks/${taskA}`), ctx(taskA))).status).toBe(200);
    expect(removed.some((k) => k.includes(fa.id))).toBe(true);
    expect((await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?taskId=${taskA}`)))).files).toEqual([]);
  });
});

describe("what happens to the files when things are deleted", () => {
  const cron = (secret = "s3cret") => purgeCron(new Request("https://nexus.test/api/cron/purge-deleted", { headers: { authorization: `Bearer ${secret}` } }));

  it("the daily purge removes the files of a task deleted from Lưu trữ more than 24 hours ago, and keeps the others", async () => {
    process.env.CRON_SECRET = "s3cret";
    const old = await makeTask(A);
    const fresh = await makeTask(A);
    const keep = await makeTask(A);
    const fOld = await attach(A, old);
    const fFresh = await attach(A, fresh);
    const fKeep = await attach(A, keep);
    await t.asOwner();
    await t.raw.execute(sql`update plan_tasks set archived_at = now() - interval '3 days', deleted_at = now() - interval '30 hours' where id = ${old}`);
    await t.raw.execute(sql`update plan_tasks set archived_at = now() - interval '3 days', deleted_at = now() - interval '2 hours' where id = ${fresh}`);
    await t.asApp();
    removed.length = 0;
    const res = await cron();
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ files: 1 });
    expect(removed.some((k) => k.includes(fOld.id))).toBe(true);
    expect(removed.some((k) => k.includes(fFresh.id) || k.includes(fKeep.id))).toBe(false);
    as(A);
    const left = (await json(await GET(req("GET")))).files.map((f: { id: string }) => f.id);
    expect(left).toContain(fFresh.id);
    expect(left).toContain(fKeep.id);
    expect(left).not.toContain(fOld.id);
    delete process.env.CRON_SECRET;
  });

  it("the export lists a person's attachments (never their storage key) and deleting the account hands back every key", async () => {
    const C = await upsertUser(t.db, { email: "fc@example.com", name: "C" });
    EMAIL[C] = "fc@example.com";
    const task = await makeTask(C);
    const file = await attach(C, task, { name: "ghi-chu.txt" });
    const doc = await exportAccount(t.db, C);
    expect(doc.taskFiles).toEqual([expect.objectContaining({ id: file.id, taskId: task, name: "ghi-chu.txt", ext: "TXT" })]);
    expect(JSON.stringify(doc.taskFiles)).not.toContain("storage");
    const gone = await deleteAccount(t.db, C);
    expect(gone.removed).toBe(true);
    expect(gone.fileKeys.some((k) => k.includes(file.id))).toBe(true);
    const rows = await withUser(t.db, A, (tx) => tx.execute(sql`select count(*)::int as n from task_files`));
    expect((rows.rows[0] as { n: number }).n).toBeGreaterThan(0); // the others' files are untouched
  });
});

describe("files attached to a note", () => {
  it("go through the same flow, are listed by note, and a note and a task each have their own ten", async () => {
    const note = await makeNote(A);
    const task = await makeTask(A);
    as(A);
    const res = await POST(req("POST", { noteId: note, name: "tham-khao.pdf", size: 4096, type: "application/pdf" }));
    expect(res.status).toBe(201);
    const ticket = await json(res);
    expect(ticket.file).toMatchObject({ noteId: note, taskId: null, status: "uploading" });
    files.set(keyOf(ticket as { upload: { url: string } }), 4096);
    expect((await completeRoute(req("POST"), ctx(ticket.file.id))).status).toBe(200);
    const byNote = (await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?noteId=${note}`)))).files;
    expect(byNote.map((f: { id: string }) => f.id)).toEqual([ticket.file.id]);
    expect((await json(await GET(req("GET", undefined, `https://nexus.test/api/task-files?taskId=${task}`)))).files).toEqual([]);
    for (let i = 0; i < 9; i++) {
      const r = await json(await POST(req("POST", { noteId: note, name: `n${i}.pdf`, size: 10, type: "" })));
      files.set(keyOf(r as { upload: { url: string } }), 10);
      await completeRoute(req("POST"), ctx(r.file.id));
    }
    const full = await POST(req("POST", { noteId: note, name: "mot-nua.pdf", size: 10 }));
    expect(full.status).toBe(422);
    expect((await json(full)).error.message).toContain("ghi chú");
    expect((await start(A, task)).status).toBe(201); // the task still has room
  });

  it("needs exactly one of taskId and noteId, and a note that is the person's", async () => {
    const note = await makeNote(A);
    const task = await makeTask(A);
    as(A);
    expect((await POST(req("POST", { name: "a.pdf", size: 1 }))).status).toBe(422);
    expect((await POST(req("POST", { taskId: task, noteId: note, name: "a.pdf", size: 1 }))).status).toBe(422);
    as(B);
    expect((await POST(req("POST", { noteId: note, name: "a.pdf", size: 1 }))).status).toBe(404);
    expect((await POST(req("POST", { noteId: crypto.randomUUID(), name: "a.pdf", size: 1 }))).status).toBe(404);
  });

  it("are removed from the bucket when the note is deleted, and the daily purge removes those of a note deleted long ago", async () => {
    const gone = await makeNote(A);
    as(A);
    const r = await json(await POST(req("POST", { noteId: gone, name: "se-mat.pdf", size: 100 })));
    files.set(keyOf(r as { upload: { url: string } }), 100);
    await completeRoute(req("POST"), ctx(r.file.id));
    removed.length = 0;
    expect((await deleteNoteRoute(req("DELETE", undefined, `https://nexus.test/api/notes/${gone}`), ctx(gone))).status).toBe(200);
    expect(removed.some((k) => k.includes(r.file.id))).toBe(true);

    process.env.CRON_SECRET = "s3cret";
    const old = await makeNote(A);
    as(A);
    const o = await json(await POST(req("POST", { noteId: old, name: "cu.pdf", size: 100 })));
    files.set(keyOf(o as { upload: { url: string } }), 100);
    await completeRoute(req("POST"), ctx(o.file.id));
    await t.asOwner();
    await t.raw.execute(sql`update notes set archived_at = now() - interval '3 days', deleted_at = now() - interval '30 hours' where id = ${old}`);
    await t.asApp();
    removed.length = 0;
    const res = await purgeCron(new Request("https://nexus.test/api/cron/purge-deleted", { headers: { authorization: "Bearer s3cret" } }));
    expect(res.status).toBe(200);
    expect(removed.some((k) => k.includes(o.file.id))).toBe(true);
    delete process.env.CRON_SECRET;
  });

  it("the export lists them with their note", async () => {
    const C = await upsertUser(t.db, { email: "fd@example.com", name: "D" });
    EMAIL[C] = "fd@example.com";
    const note = await makeNote(C);
    as(C);
    const r = await json(await POST(req("POST", { noteId: note, name: "ghi-chu.txt", size: 50 })));
    files.set(keyOf(r as { upload: { url: string } }), 50);
    await completeRoute(req("POST"), ctx(r.file.id));
    const doc = await exportAccount(t.db, C);
    expect(doc.taskFiles).toEqual([expect.objectContaining({ id: r.file.id, noteId: note, taskId: null, name: "ghi-chu.txt" })]);
  });
});
