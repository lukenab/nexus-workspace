import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { POST as archiveRoute } from "@/app/api/archive/[type]/[id]/[action]/route";
import { DELETE as categoryDelete, PATCH as categoryPatch } from "@/app/api/note-categories/[id]/route";
import { GET as categoriesGet, POST as categoriesPost } from "@/app/api/note-categories/route";
import { POST as importCategoriesRoute } from "@/app/api/note-categories/import/route";
import { DELETE, PATCH } from "@/app/api/notes/[id]/route";
import { POST as importRoute } from "@/app/api/notes/import/route";
import { GET, POST } from "@/app/api/notes/route";
import { PATCH as patchTask } from "@/app/api/tasks/[id]/route";
import { POST as importTasksRoute } from "@/app/api/tasks/import/route";
import { GET as tasksGet, POST as tasksPost } from "@/app/api/tasks/route";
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
  A = await upsertUser(t.db, { email: "na@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "nb@example.com", name: "B" });
  EMAIL[A] = "na@example.com";
  EMAIL[B] = "nb@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "na@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/notes", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();

type Note = { id: string; title: string; categoryId: string | null; updatedAt: string; blocks: unknown[]; pinned: boolean; archivedAt: string | null; deletedAt: string | null; source: string; draft: string };
const make = async (who: string, body: Record<string, unknown> = {}): Promise<Note> => {
  as(who);
  const res = await POST(req("POST", { title: "Ghi chú", ...body }));
  expect(res.status, JSON.stringify(body)).toBe(201);
  return (await json(res)).note;
};
const listAll = async (who: string, query = "?scope=all&limit=100"): Promise<Note[]> => {
  as(who);
  return (await json(await GET(req("GET", undefined, `https://nexus.test/api/notes${query}`)))).items;
};
const category = async (who: string, body: Record<string, unknown>) => {
  as(who);
  return categoriesPost(req("POST", body, "https://nexus.test/api/note-categories"));
};
const archive = (type: string, id: string, action: string) => archiveRoute(req("POST", undefined, "https://nexus.test/api/archive"), { params: Promise.resolve({ type, id, action }) });

describe("every note route", () => {
  it("answers 401 without a session", async () => {
    as(null);
    const id = uuid();
    for (const call of [
      () => GET(req("GET")),
      () => POST(req("POST", {})),
      () => PATCH(req("PATCH", { title: "x" }), ctx(id)),
      () => DELETE(req("DELETE"), ctx(id)),
      () => categoriesGet(req("GET")),
      () => categoriesPost(req("POST", { name: "x" })),
      () => importRoute(req("POST", { notes: [] })),
      () => importCategoriesRoute(req("POST", { categories: [] })),
    ]) {
      expect((await call()).status).toBe(401);
    }
  });
  it("answers 503 without a database, and 403 for a change from another site", async () => {
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await POST(req("POST", { title: "x" }, undefined, { origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("categories", () => {
  it("makes categories in order, with the id the browser sent, and lists only the person's own", async () => {
    const id = uuid();
    const res = await category(A, { id, name: "  SWD392  ", color: "#7a56c4" });
    expect(res.status).toBe(201);
    expect((await json(res)).category).toMatchObject({ id, name: "SWD392", color: "#7a56c4" });
    expect((await category(A, { name: "MMA301" })).status).toBe(201);
    as(A);
    const mine = (await json(await categoriesGet(req("GET")))).categories;
    expect(mine.map((c: { name: string }) => c.name)).toEqual(["SWD392", "MMA301"]);
    as(B);
    expect((await json(await categoriesGet(req("GET")))).categories).toEqual([]);
  });
  it("refuses an empty name, a long one, Hộp thư, a bad color, a bad id and a name already there (ignoring case)", async () => {
    const field = async (body: unknown) => Object.keys((await json(await category(A, body as Record<string, unknown>))).error?.fields ?? {});
    expect(await field({ name: "   " })).toContain("name");
    expect(await field({ name: "x".repeat(41) })).toContain("name");
    expect(await field({ name: "hộp thư" })).toContain("name");
    expect(await field({ name: "Mục tốt", color: "red" })).toContain("color");
    expect(await field({ name: "Mục tốt", id: "c1" })).toContain("id");
    await category(A, { name: "Trùng tên" });
    expect((await category(A, { name: "trùng TÊN" })).status).toBe(422);
    expect((await category(B, { name: "Trùng tên" })).status).toBe(201); // another person may use the same name
  });
  it("answers 409 for an id that is already used, by anybody", async () => {
    const id = uuid();
    await category(A, { id, name: "Một mục" });
    expect((await category(A, { id, name: "Mục khác" })).status).toBe(409);
    expect((await category(B, { id, name: "Mục của B" })).status).toBe(409);
  });
});

describe("rename and delete a category", () => {
  const patchCat = (who: string, id: string, body: unknown) => (as(who), categoryPatch(req("PATCH", body, `https://nexus.test/api/note-categories/${id}`), ctx(id)));
  const deleteCat = (who: string, id: string) => (as(who), categoryDelete(req("DELETE", undefined, `https://nexus.test/api/note-categories/${id}`), ctx(id)));

  it("renames and recolors, refusing the names a new category would be refused", async () => {
    const c = (await json(await category(A, { name: "Cũ" }))).category;
    const other = (await json(await category(A, { name: "Khác" }))).category;
    const ok = await patchCat(A, c.id, { name: "  Mới  ", color: "#112233" });
    expect(ok.status).toBe(200);
    expect((await json(ok)).category).toMatchObject({ id: c.id, name: "Mới", color: "#112233" });
    expect((await patchCat(A, c.id, { name: "" })).status).toBe(422);
    expect((await patchCat(A, c.id, { name: "Hộp thư" })).status).toBe(422);
    expect((await patchCat(A, c.id, { name: "khác" })).status).toBe(422); // another category has it (ignoring case)
    expect((await patchCat(A, c.id, { name: "MỚI" })).status).toBe(200); // its own name, other case: fine
    expect((await patchCat(A, c.id, { color: "red" })).status).toBe(422);
    expect((await patchCat(A, c.id, {})).status).toBe(422);
    await deleteCat(A, c.id);
    await deleteCat(A, other.id);
  });

  it("is the person's own only: 404 for somebody else's, and for a made-up id", async () => {
    const c = (await json(await category(A, { name: "Của A" }))).category;
    expect((await patchCat(B, c.id, { name: "Của B" })).status).toBe(404);
    expect((await deleteCat(B, c.id)).status).toBe(404);
    expect((await patchCat(A, uuid(), { name: "x" })).status).toBe(404);
    expect((await patchCat(A, "not-a-uuid", { name: "x" })).status).toBe(404);
    await deleteCat(A, c.id);
  });

  it("deletes the category and keeps its notes, which move to Hộp thư", async () => {
    const c = (await json(await category(A, { name: "Sắp xóa" }))).category;
    const n = await make(A, { title: "Còn lại", categoryId: c.id });
    expect((await deleteCat(A, c.id)).status).toBe(200);
    expect((await listAll(A)).find((x) => x.id === n.id)?.categoryId).toBeNull();
    expect((await json(await categoriesGet(req("GET", undefined, "https://nexus.test/api/note-categories")))).categories.some((x: { id: string }) => x.id === c.id)).toBe(false);
    expect((await deleteCat(A, c.id)).status).toBe(404);
  });
});

describe("create", () => {
  it("makes a note with the defaults, the id the browser sent, and its blocks", async () => {
    const id = uuid();
    const blocks = [{ k: "h", text: "Mục tiêu" }, { k: "p", text: "Nội dung" }, { k: "check", items: [{ t: "Việc", done: true }] }];
    const note = await make(A, { id, title: "Bài học", blocks, pinned: true, draft: "viết tiếp" });
    expect(note).toMatchObject({ id, title: "Bài học", pinned: true, draft: "viết tiếp", categoryId: null, source: "manual", archivedAt: null, deletedAt: null });
    expect(note.blocks).toEqual(blocks);
    expect(new Date(note.updatedAt).getTime()).not.toBeNaN();
    expect(await make(A, { title: "" })).toMatchObject({ title: "", blocks: [], pinned: false });
  });
  it("keeps a list with bullets or numbers (a checklist with `list`, and `start` for numbers), and refuses a style that does not exist and a start that is not a number", async () => {
    const blocks = [{ k: "check", list: "disc", items: [{ t: "một", done: false }, { t: "hai", done: false }] }, { k: "check", list: "paren", start: 3, items: [{ t: "ba", done: false }] }, { k: "check", items: [{ t: "việc", done: true }] }];
    const note = await make(A, { blocks });
    expect(note.blocks).toEqual(blocks);
    expect((await listAll(A)).find((n) => n.id === note.id)?.blocks).toEqual(blocks);
    as(A);
    expect((await POST(req("POST", { title: "x", blocks: [{ k: "check", list: "star", items: [] }] }))).status).toBe(422);
    expect((await POST(req("POST", { title: "x", blocks: [{ k: "check", list: "decimal", start: "3", items: [] }] }))).status).toBe(422);
  });
  it("keeps the frame of a block of text and a label on code, and refuses a frame color or a label that does not fit", async () => {
    const blocks = [{ k: "p", text: "Trong khung", f: "blue" }, { k: "h", text: "Tiêu đề", f: "gray" }, { k: "quote", text: "Trích", f: "purple" }, { k: "code", text: '{ "a": 1 }', lang: "json" }];
    const note = await make(A, { blocks });
    expect(note.blocks).toEqual(blocks);
    as(A);
    const bad = (b: unknown) => POST(req("POST", { title: "x", blocks: [b] }));
    expect((await bad({ k: "p", text: "x", f: "pink" })).status).toBe(422);
    expect((await bad({ k: "code", text: "x", lang: "x".repeat(31) })).status).toBe(422);
  });
  it("keeps the source of an email saved from the mailbox", async () => {
    expect((await make(A, { source: "gmail", title: "Mail" })).source).toBe("gmail");
  });
  it("keeps the format of a block of text and a table, and refuses a color that is not hex, a bad alignment and a table that is too big", async () => {
    const blocks = [{ k: "p", text: "Đậm giữa", b: true, i: true, u: true, c: "#c2453c", a: "center" }, { k: "table", rows: [["Tên", "Điểm"], ["An", "9"]] }];
    const note = await make(A, { blocks });
    expect(note.blocks).toEqual(blocks);
    expect((await listAll(A)).find((n) => n.id === note.id)?.blocks).toEqual(blocks);
    as(A);
    const bad = (b: unknown) => POST(req("POST", { title: "x", blocks: [b] }));
    expect((await bad({ k: "p", text: "x", c: "red" })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", a: "middle" })).status).toBe(422);
    expect((await bad({ k: "table", rows: [] })).status).toBe(422);
    expect((await bad({ k: "table", rows: [["a"]].concat(Array.from({ length: 30 }, () => ["a"])) })).status).toBe(422);
    expect((await bad({ k: "table", rows: [Array.from({ length: 9 }, () => "a")] })).status).toBe(422);
    expect((await bad({ k: "table", rows: [["x".repeat(501)]] })).status).toBe(422);
  });
  it("keeps the formatting of part of a text (marks) and the widths of the columns of a table, and refuses ones that do not fit", async () => {
    const blocks = [
      { k: "p", text: "Project Charter", marks: [{ s: 0, e: 7, b: true }, { s: 8, e: 15, i: true, c: "#3a73b8", z: 24 }] },
      { k: "table", rows: [["Tên", "Điểm"], ["An", "9"]], widths: [180, 90], marks: [[[{ s: 0, e: 3, b: true }], []], [[], [{ s: 0, e: 1, h: "#f2c94c" }]]] },
    ];
    const note = await make(A, { blocks });
    expect(note.blocks).toEqual(blocks);
    expect((await listAll(A)).find((n) => n.id === note.id)?.blocks).toEqual(blocks);
    as(A);
    const bad = (b: unknown) => POST(req("POST", { title: "x", blocks: [b] }));
    expect((await bad({ k: "p", text: "x", marks: [{ s: 0, e: 1, c: "red" }] })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: [{ s: -1, e: 1, b: true }] })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: [{ s: 0, e: 1, b: false }] })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: Array.from({ length: 1001 }, () => ({ s: 0, e: 1, b: true })) })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: [{ s: 0, e: 1, h: "yellow" }] })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: [{ s: 0, e: 1, z: 7 }] })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: [{ s: 0, e: 1, z: 73 }] })).status).toBe(422);
    expect((await bad({ k: "p", text: "x", marks: [{ s: 0, e: 1, z: 18.5 }] })).status).toBe(422);
    expect((await bad({ k: "table", rows: [["a"]], marks: [[[{ s: 0, e: 1, c: "red" }]]] })).status).toBe(422);
    expect((await bad({ k: "table", rows: [["a"]], widths: [10] })).status).toBe(422);
    expect((await bad({ k: "table", rows: [["a"]], widths: [5000] })).status).toBe(422);
    expect((await bad({ k: "table", rows: [["a"]], widths: Array.from({ length: 9 }, () => 100) })).status).toBe(422);
  });
  it("refuses what does not fit, naming the field", async () => {
    as(A);
    const field = async (body: unknown) => Object.keys((await json(await POST(req("POST", body)))).error.fields ?? {}).map((k) => k.split(".")[0]);
    expect(await field({ title: "x".repeat(301) })).toContain("title");
    expect(await field({ draft: "x".repeat(20_001) })).toContain("draft");
    expect(await field({ categoryId: "swd" })).toContain("categoryId");
    expect(await field({ id: "n1" })).toContain("id");
    expect(await field({ blocks: [{ k: "image", text: "x" }] })).toContain("blocks");
    expect(await field({ blocks: [{ k: "check", items: [{ t: "x" }] }] })).toContain("blocks");
    expect(await field({ blocks: Array.from({ length: 501 }, () => ({ k: "p", text: "x" })) })).toContain("blocks");
    expect(await field({ pinned: "yes" })).toContain("pinned");
    expect(await field({ source: "email" })).toContain("source");
  });
  it("accepts a category of the person and answers not found for somebody else's", async () => {
    const mine = (await json(await category(A, { name: "Mục của A cho ghi chú" }))).category;
    const theirs = (await json(await category(B, { name: "Mục của B cho ghi chú" }))).category;
    expect((await make(A, { categoryId: mine.id })).categoryId).toBe(mine.id);
    as(A);
    expect((await POST(req("POST", { categoryId: theirs.id }))).status).toBe(404);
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
  it("pages through the notes with no repeats and no gaps, 100 at most", async () => {
    const C = await upsertUser(t.db, { email: "nc@example.com", name: "C" });
    EMAIL[C] = "nc@example.com";
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) ids.push((await make(C, { title: `N${i}` })).id);
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      as(C);
      const res: Record<string, any> = await json(await GET(req("GET", undefined, `https://nexus.test/api/notes?limit=3${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`))); // eslint-disable-line @typescript-eslint/no-explicit-any
      seen.push(...res.items.map((i: Note) => i.id));
      cursor = res.nextCursor;
      pages++;
    } while (cursor && pages < 10);
    expect(pages).toBe(3);
    expect([...seen].sort()).toEqual([...ids].sort());
    expect(new Set(seen).size).toBe(7);
    as(C);
    expect((await GET(req("GET", undefined, "https://nexus.test/api/notes?limit=101"))).status).toBe(422);
  });
  it("does not show another person's notes, and hides archived ones unless asked", async () => {
    const mine = await make(A, { title: "Chỉ của A" });
    expect((await listAll(B)).map((n) => n.id)).not.toContain(mine.id);
    const live = await make(A, { title: "Đang dùng" });
    const away = await make(A, { title: "Đã cất" });
    as(A);
    expect((await archive("note", away.id, "archive")).status).toBe(200);
    expect((await listAll(A, "?limit=100")).map((n) => n.id)).not.toContain(away.id);
    const all = await listAll(A);
    expect(all.map((n) => n.id)).toEqual(expect.arrayContaining([live.id, away.id]));
    expect(all.find((n) => n.id === away.id)?.archivedAt).not.toBeNull();
  });
});

describe("change", () => {
  it("changes only the fields sent and moves updatedAt", async () => {
    const note = await make(A, { title: "Cũ", draft: "d", blocks: [{ k: "p", text: "giữ" }] });
    await new Promise((r) => setTimeout(r, 5));
    as(A);
    const res = await PATCH(req("PATCH", { title: "Mới", pinned: true }), ctx(note.id));
    expect(res.status).toBe(200);
    const after = (await json(res)).note;
    expect(after).toMatchObject({ title: "Mới", pinned: true, draft: "d", blocks: [{ k: "p", text: "giữ" }] });
    expect(new Date(after.updatedAt).getTime()).toBeGreaterThan(new Date(note.updatedAt).getTime());
  });
  it("refuses an empty change, answers 404 for another person's note and moves a note to Hộp thư with null", async () => {
    const mine = (await json(await category(A, { name: "Mục để chuyển" }))).category;
    const note = await make(A, { categoryId: mine.id });
    as(A);
    expect((await PATCH(req("PATCH", {}), ctx(note.id))).status).toBe(422);
    expect((await json(await PATCH(req("PATCH", { categoryId: null }), ctx(note.id)))).note.categoryId).toBeNull();
    as(B);
    expect((await PATCH(req("PATCH", { title: "hack" }), ctx(note.id))).status).toBe(404);
    expect((await DELETE(req("DELETE"), ctx(note.id))).status).toBe(404);
    expect((await PATCH(req("PATCH", { title: "x" }), ctx("not-a-uuid"))).status).toBe(404);
  });
  it("answers 409 when the note changed since the browser saw it, and accepts the version it saw", async () => {
    const note = await make(A, { title: "Chung" });
    as(A);
    const first = await PATCH(req("PATCH", { title: "Tab A", updatedAt: note.updatedAt }), ctx(note.id));
    expect(first.status).toBe(200);
    const stale = await PATCH(req("PATCH", { title: "Tab B", updatedAt: note.updatedAt }), ctx(note.id));
    expect(stale.status).toBe(409);
    expect((await json(stale)).error.code).toBe("conflict");
    expect((await listAll(A)).find((n) => n.id === note.id)?.title).toBe("Tab A");
    const fresh = (await json(first)).note.updatedAt;
    expect((await PATCH(req("PATCH", { title: "Tab B lần hai", updatedAt: fresh }), ctx(note.id))).status).toBe(200);
  });
  it("deletes a note for good", async () => {
    const note = await make(A);
    as(A);
    expect((await DELETE(req("DELETE"), ctx(note.id))).status).toBe(200);
    expect((await DELETE(req("DELETE"), ctx(note.id))).status).toBe(404);
    expect((await listAll(A)).map((n) => n.id)).not.toContain(note.id);
  });
});

describe("Lưu trữ for notes", () => {
  it("puts a note away, brings it back, deletes it with an undo, in the order the server allows", async () => {
    const note = await make(A, { title: "Cất đi" });
    as(A);
    expect((await archive("note", note.id, "restore")).status).toBe(404); // not archived
    expect((await archive("note", note.id, "archive")).status).toBe(200);
    expect((await archive("note", note.id, "delete")).status).toBe(200);
    expect((await listAll(A)).find((n) => n.id === note.id)?.deletedAt).not.toBeNull();
    expect((await archive("note", note.id, "undo")).status).toBe(200);
    expect((await archive("note", note.id, "restore")).status).toBe(200);
    expect((await listAll(A)).find((n) => n.id === note.id)).toMatchObject({ archivedAt: null, deletedAt: null });
    as(B);
    expect((await archive("note", note.id, "archive")).status).toBe(404);
  });
});

describe("import (owner only)", () => {
  it("sends the categories once, matching by name, and answers 403 for anybody else", async () => {
    const O = await upsertUser(t.db, { email: "owner-import@example.com", name: "O" });
    EMAIL[O] = "owner-import@example.com";
    process.env.OWNER_EMAIL = "owner-import@example.com";
    const body = { categories: [{ localId: "swd", name: "SWD392", color: "#7a56c4" }, { localId: "idea", name: "Ý tưởng" }, { localId: "bad", name: "Hộp thư" }] };
    as(O);
    const first = (await json(await importCategoriesRoute(req("POST", body, "https://nexus.test/api/note-categories/import")))).categories;
    expect(first.map((c: { localId: string }) => c.localId)).toEqual(["swd", "idea", "bad"]);
    expect(first[0].id).toMatch(/^[0-9a-f]{8}-/);
    expect(first[2].id).toBeNull(); // Hộp thư is not a category
    const again = (await json(await importCategoriesRoute(req("POST", { categories: [{ localId: "x", name: "swd392" }] }, "https://nexus.test/api/note-categories/import")))).categories;
    expect(again[0].id).toBe(first[0].id);
    as(O);
    expect((await json(await categoriesGet(req("GET")))).categories).toHaveLength(2);
    as(B);
    expect((await importCategoriesRoute(req("POST", body, "https://nexus.test/api/note-categories/import"))).status).toBe(403);
  });
  it("brings notes in with new ids, keeps archived and deleted times and their order, drops a category that is not theirs", async () => {
    const O = (await json(await meLike())).userId as string;
    const mine = (await json(await category(O, { name: "Mục nhập" }))).category;
    const theirs = (await json(await category(B, { name: "Mục của B khi nhập" }))).category;
    as(O);
    const res = await importRoute(
      req("POST", {
        notes: [
          { localId: "n1", categoryId: mine.id, title: "Thứ nhất", pinned: true, draft: "", blocks: [{ k: "p", text: "a" }] },
          { localId: "n2", categoryId: theirs.id, title: "Thứ hai", pinned: false, draft: "", blocks: [], archivedAt: "2026-11-25T01:00:00.000Z" },
          { localId: "n3", categoryId: null, title: "Thứ ba", pinned: false, draft: "", blocks: [], archivedAt: "2026-11-25T01:00:00.000Z", deletedAt: "2026-11-25T02:00:00.000Z", source: "gmail" },
        ],
      }, "https://nexus.test/api/notes/import"),
    );
    expect(res.status).toBe(200);
    const ids = (await json(res)).notes as { localId: string; id: string }[];
    expect(ids.map((i) => i.localId)).toEqual(["n1", "n2", "n3"]);
    const all = await listAll(O);
    const byTitle = (title: string) => all.find((n) => n.title === title)!;
    expect(byTitle("Thứ nhất")).toMatchObject({ id: ids[0].id, categoryId: mine.id, pinned: true });
    expect(byTitle("Thứ hai")).toMatchObject({ categoryId: null });
    expect(byTitle("Thứ hai").archivedAt).not.toBeNull();
    expect(byTitle("Thứ ba")).toMatchObject({ source: "gmail" });
    expect(byTitle("Thứ ba").deletedAt).not.toBeNull();
    expect(new Date(byTitle("Thứ nhất").updatedAt).getTime()).toBeGreaterThan(new Date(byTitle("Thứ hai").updatedAt).getTime());
    as(B);
    expect((await importRoute(req("POST", { notes: [] }, "https://nexus.test/api/notes/import"))).status).toBe(403);
    as(O);
    expect((await importRoute(req("POST", { notes: Array.from({ length: 101 }, (_, i) => ({ localId: `${i}`, categoryId: null, title: "x", pinned: false, draft: "", blocks: [] })) }, "https://nexus.test/api/notes/import"))).status).toBe(422);
  });
});

/** Which user is the owner here: the one that signs in as OWNER_EMAIL. */
async function meLike(): Promise<Response> {
  const O = await upsertUser(t.db, { email: "owner-notes@example.com", name: "O2" });
  EMAIL[O] = "owner-notes@example.com";
  process.env.OWNER_EMAIL = "owner-notes@example.com";
  return Response.json({ userId: O });
}

describe("links from tasks to notes", () => {
  const newTask = async (who: string, body: Record<string, unknown>) => {
    as(who);
    return tasksPost(req("POST", { title: "Việc", ...body }, "https://nexus.test/api/tasks"));
  };
  it("keeps the links a task is made with and the links a change replaces them with", async () => {
    const n1 = await make(A, { title: "Liên kết 1" });
    const n2 = await make(A, { title: "Liên kết 2" });
    const res = await newTask(A, { links: [n1.id] });
    expect(res.status).toBe(201);
    const task = (await json(res)).task;
    expect(task.links).toEqual([n1.id]);
    as(A);
    const changed = await patchTask(req("PATCH", { links: [n2.id, n1.id], updatedAt: task.updatedAt }, "https://nexus.test/api/tasks"), ctx(task.id));
    expect(changed.status).toBe(200);
    expect((await json(changed)).task.links.sort()).toEqual([n1.id, n2.id].sort());
    as(A);
    const cleared = await patchTask(req("PATCH", { links: [] }, "https://nexus.test/api/tasks"), ctx(task.id));
    expect((await json(cleared)).task.links).toEqual([]);
    as(A);
    const listed = (await json(await tasksGet(req("GET", undefined, "https://nexus.test/api/tasks?scope=all&limit=100")))).items;
    expect(listed.find((x: { id: string }) => x.id === task.id).links).toEqual([]);
  });
  it("answers not found for a note that is somebody else's, and refuses a link that is not a uuid", async () => {
    const theirs = await make(B, { title: "Của B" });
    expect((await newTask(A, { links: [theirs.id] })).status).toBe(404);
    expect((await newTask(A, { links: ["n1"] })).status).toBe(422);
  });
  it("loses the link when the note is deleted for good, and keeps it while the note is only put away", async () => {
    const note = await make(A, { title: "Sẽ xóa" });
    const task = (await json(await newTask(A, { links: [note.id] }))).task;
    as(A);
    await archive("note", note.id, "archive");
    as(A);
    let listed = (await json(await tasksGet(req("GET", undefined, "https://nexus.test/api/tasks?scope=all&limit=100")))).items;
    expect(listed.find((x: { id: string }) => x.id === task.id).links).toEqual([note.id]);
    as(A);
    await DELETE(req("DELETE"), ctx(note.id));
    as(A);
    listed = (await json(await tasksGet(req("GET", undefined, "https://nexus.test/api/tasks?scope=all&limit=100")))).items;
    expect(listed.find((x: { id: string }) => x.id === task.id).links).toEqual([]);
  });
  it("imports tasks with their links, dropping links to notes that are not the person's", async () => {
    const O = await upsertUser(t.db, { email: "owner-links@example.com", name: "O3" });
    EMAIL[O] = "owner-links@example.com";
    process.env.OWNER_EMAIL = "owner-links@example.com";
    const mine = await make(O, { title: "Ghi chú của chủ" });
    const theirs = await make(B, { title: "Ghi chú của B" });
    as(O);
    const res = await importTasksRoute(
      req("POST", { tasks: [{ localId: "t1", title: "Việc nhập", subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [mine.id, theirs.id] }] }, "https://nexus.test/api/tasks/import"),
    );
    expect(res.status).toBe(200);
    as(O);
    const listed = (await json(await tasksGet(req("GET", undefined, "https://nexus.test/api/tasks?scope=all&limit=100")))).items;
    expect(listed.find((x: { title: string }) => x.title === "Việc nhập").links).toEqual([mine.id]);
  });
});
