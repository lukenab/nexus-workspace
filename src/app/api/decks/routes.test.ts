import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { POST as archiveRoute } from "@/app/api/archive/[type]/[id]/[action]/route";
import { DELETE, PATCH } from "@/app/api/decks/[id]/route";
import { DELETE as itemDelete, PATCH as itemPatch, PUT as itemRoute } from "@/app/api/decks/[id]/items/[itemId]/route";
import { POST as itemAdd } from "@/app/api/decks/[id]/items/route";
import { POST as restartRoute } from "@/app/api/decks/[id]/restart/route";
import { PUT as statesRoute } from "@/app/api/decks/[id]/states/route";
import { POST as importRoute } from "@/app/api/decks/import/route";
import { GET, POST } from "@/app/api/decks/route";
import { DELETE as deleteDocumentRoute } from "@/app/api/documents/[id]/route";
import { POST as completeRoute } from "@/app/api/documents/[id]/complete/route";
import { GET as urlRoute } from "@/app/api/documents/[id]/url/route";
import { POST as importDocumentsRoute } from "@/app/api/documents/import/route";
import { GET as documentsGet, POST as documentsPost } from "@/app/api/documents/route";
import { POST as importLogRoute } from "@/app/api/learn/log/import/route";
import { GET as logGet, PUT as logPut } from "@/app/api/learn/log/route";
import * as subjectsRepo from "@/db/repos/subjects";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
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
  A = await upsertUser(t.db, { email: "la@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "lb@example.com", name: "B" });
  EMAIL[A] = "la@example.com";
  EMAIL[B] = "lb@example.com";
  setObjectStoreForTests(store);
}, 60_000);
afterAll(() => {
  setObjectStoreForTests(null);
  return t.close();
});
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "la@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/decks", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();

const card = (n: number, over: Record<string, unknown> = {}) => ({ q: `Câu ${n}?`, a: `Đáp ${n}`, ease: 2.5, ivl: 0, dueDate: "2026-11-26", ...over });
const quiz = (n: number) => ({ q: `Trắc nghiệm ${n}?`, a: "Đúng", opts: ["Sai 1", "Đúng", "Sai 2", "Sai 3"], ans: 1, ex: "Vì thế.", ease: 2.5, ivl: 0, dueDate: "2026-11-26" });
type Deck = { id: string; title: string; subjectId: string | null; kind: string; lastAt: string | null; archivedAt: string | null; deletedAt: string | null; items: { id: string; q: string; a: string; opts?: string[]; ans?: number; ex?: string; ease: number; ivl: number; dueDate: string }[] };
const make = async (who: string, body: Record<string, unknown> = {}): Promise<Deck> => {
  as(who);
  const res = await POST(req("POST", { title: "Bộ thẻ", kind: "cards", subjectId: null, items: [card(1), card(2)], ...body }));
  expect(res.status, JSON.stringify(body)).toBe(201);
  return (await json(res)).deck;
};
const listAll = async (who: string, scope = "all"): Promise<Deck[]> => {
  as(who);
  return (await json(await GET(req("GET", undefined, `https://nexus.test/api/decks?scope=${scope}`)))).decks;
};
const archive = (type: string, id: string, action: string) => archiveRoute(req("POST", undefined, "https://nexus.test/api/archive"), { params: Promise.resolve({ type, id, action }) });
const subject = async (who: string, name: string) => {
  const r = await subjectsRepo.createSubject(t.db, who, name);
  if (!r.ok) throw new Error("subject");
  return r.subject.id;
};

describe("every learn route", () => {
  it("answers 401 without a session", async () => {
    as(null);
    const id = uuid();
    for (const call of [
      () => GET(req("GET")),
      () => POST(req("POST", {})),
      () => PATCH(req("PATCH", { title: "x" }), ctx(id)),
      () => DELETE(req("DELETE"), ctx(id)),
      () => itemRoute(req("PUT", { ease: 2.5, ivl: 1, dueDate: "2026-11-27" }), { params: Promise.resolve({ id, itemId: id }) }),
      () => restartRoute(req("POST"), ctx(id)),
      () => statesRoute(req("PUT", { items: [] }), ctx(id)),
      () => importRoute(req("POST", { decks: [] })),
      () => documentsGet(req("GET")),
      () => documentsPost(req("POST", {})),
      () => logGet(req("GET")),
      () => logPut(req("PUT", {})),
      () => importLogRoute(req("POST", { entries: [] })),
      () => importDocumentsRoute(req("POST", { documents: [] })),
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

describe("decks", () => {
  it("makes a deck with the ids the browser chose, its cards in order, and the schedule of each", async () => {
    const id = uuid();
    const i1 = uuid();
    const deck = await make(A, { id, title: "SWD392 · Design Pattern", items: [card(1, { id: i1, ease: 2.2, ivl: 6, dueDate: "2026-12-02" }), card(2)], lastAt: "2026-11-25T08:00:00.000Z" });
    expect(deck).toMatchObject({ id, title: "SWD392 · Design Pattern", kind: "cards", subjectId: null, lastAt: "2026-11-25T08:00:00.000Z", archivedAt: null, deletedAt: null });
    expect(deck.items.map((i) => i.q)).toEqual(["Câu 1?", "Câu 2?"]);
    expect(deck.items[0]).toMatchObject({ id: i1, ease: 2.2, ivl: 6, dueDate: "2026-12-02" });
  });
  it("keeps the options, the right answer and the explanation of a quiz", async () => {
    const deck = await make(A, { kind: "quiz", items: [quiz(1)] });
    expect((await listAll(A)).find((d) => d.id === deck.id)?.items[0]).toMatchObject({ opts: ["Sai 1", "Đúng", "Sai 2", "Sai 3"], ans: 1, ex: "Vì thế." });
  });
  it("refuses what does not fit, naming the field", async () => {
    as(A);
    const field = async (body: unknown) => Object.keys((await json(await POST(req("POST", { title: "x", kind: "cards", subjectId: null, items: [], ...(body as object) })))).error.fields ?? {}).map((k) => k.split(".")[0]);
    expect(await field({ kind: "mixed" })).toContain("kind");
    expect(await field({ title: "x".repeat(201) })).toContain("title");
    expect(await field({ subjectId: "swd" })).toContain("subjectId");
    expect(await field({ id: "g1" })).toContain("id");
    expect(await field({ items: [card(1, { ease: 0.5 })] })).toContain("items");
    expect(await field({ items: [card(1, { ivl: -1 })] })).toContain("items");
    expect(await field({ items: [card(1, { dueDate: "26/11/2026" })] })).toContain("items");
    expect(await field({ items: [{ ...quiz(1), ans: 9 }] })).toContain("items");
    expect(await field({ items: Array.from({ length: 501 }, (_, i) => card(i)) })).toContain("items");
  });
  it("accepts a subject of the person and answers not found for somebody else's", async () => {
    const mine = await subject(A, "Môn của A cho bộ thẻ");
    const theirs = await subject(B, "Môn của B cho bộ thẻ");
    expect((await make(A, { subjectId: mine })).subjectId).toBe(mine);
    as(A);
    expect((await POST(req("POST", { title: "x", kind: "cards", subjectId: theirs, items: [] }))).status).toBe(404);
  });
  it("answers 409 for an id that is already used, by anybody", async () => {
    const id = uuid();
    await make(A, { id });
    as(A);
    expect((await POST(req("POST", { id, title: "x", kind: "cards", subjectId: null, items: [] }))).status).toBe(409);
    as(B);
    expect((await POST(req("POST", { id, title: "x", kind: "cards", subjectId: null, items: [] }))).status).toBe(409);
  });
  it("shows only the person's own decks, and hides archived and deleted ones unless asked", async () => {
    const mine = await make(A, { title: "Chỉ của A" });
    expect((await listAll(B)).map((d) => d.id)).not.toContain(mine.id);
    const away = await make(A, { title: "Đã cất" });
    as(A);
    expect((await archive("deck", away.id, "archive")).status).toBe(200);
    expect((await listAll(A, "live")).map((d) => d.id)).not.toContain(away.id);
    expect((await listAll(A)).find((d) => d.id === away.id)?.archivedAt).toBeTruthy();
    expect((await archive("deck", away.id, "delete")).status).toBe(200);
    expect((await listAll(A)).find((d) => d.id === away.id)?.deletedAt).toBeTruthy();
    expect((await archive("deck", away.id, "undo")).status).toBe(200);
    expect((await archive("deck", away.id, "restore")).status).toBe(200);
    expect((await listAll(A, "live")).map((d) => d.id)).toContain(away.id);
    as(B);
    expect((await archive("deck", away.id, "archive")).status).toBe(404);
  });
  it("keeps the schedule of a deck that is only put away", async () => {
    const deck = await make(A, { items: [card(1, { ivl: 9, dueDate: "2026-12-05" })] });
    as(A);
    await archive("deck", deck.id, "archive");
    expect((await listAll(A)).find((d) => d.id === deck.id)?.items[0]).toMatchObject({ ivl: 9, dueDate: "2026-12-05" });
  });
});

describe("change", () => {
  it("changes only the fields sent (title, subject, when it was last studied)", async () => {
    const deck = await make(A, { title: "Cũ" });
    as(A);
    const res = await json(await PATCH(req("PATCH", { title: "Mới", lastAt: "2026-11-26T09:00:00.000Z" }), ctx(deck.id)));
    expect(res.deck).toMatchObject({ title: "Mới", lastAt: "2026-11-26T09:00:00.000Z", kind: "cards" });
    expect(res.deck.items).toHaveLength(2);
    as(A);
    expect((await json(await PATCH(req("PATCH", { lastAt: null }), ctx(deck.id)))).deck.lastAt).toBeNull();
  });
  it("refuses an empty change, answers 404 for another person's deck, and 404 for a bad id", async () => {
    const deck = await make(A);
    as(A);
    expect((await PATCH(req("PATCH", {}), ctx(deck.id))).status).toBe(422);
    as(B);
    expect((await PATCH(req("PATCH", { title: "hack" }), ctx(deck.id))).status).toBe(404);
    expect((await DELETE(req("DELETE"), ctx(deck.id))).status).toBe(404);
    expect((await PATCH(req("PATCH", { title: "x" }), ctx("nope"))).status).toBe(404);
  });
  it("saves where an item is in the spaced repetition, and never reaches another person's", async () => {
    const deck = await make(A);
    const itemId = deck.items[0].id;
    const put = (who: string, body: unknown, d = deck.id, i = itemId) => {
      as(who);
      return itemRoute(req("PUT", body), { params: Promise.resolve({ id: d, itemId: i }) });
    };
    expect((await put(A, { ease: 2.65, ivl: 4, dueDate: "2026-11-30" })).status).toBe(200);
    expect((await listAll(A)).find((d) => d.id === deck.id)?.items[0]).toMatchObject({ ease: 2.65, ivl: 4, dueDate: "2026-11-30" });
    expect((await put(A, { ease: 0.1, ivl: 4, dueDate: "2026-11-30" })).status).toBe(422);
    expect((await put(A, { ease: 2.5, ivl: 4, dueDate: "2026-02-30" })).status).toBe(404);
    expect((await put(B, { ease: 2.5, ivl: 1, dueDate: "2026-11-30" })).status).toBe(404);
    expect((await put(A, { ease: 2.5, ivl: 1, dueDate: "2026-11-30" }, deck.id, uuid())).status).toBe(404);
  });
  it("keeps how an item stands in the pass (right, wrong, not done), and a restart puts every item of that deck back to not done without touching the schedule", async () => {
    const deck = await make(A, { items: [card(1), card(2), card(3)] });
    const other = await make(A, { items: [card(4)] });
    const put = (who: string, body: unknown, d: string, i: string) => {
      as(who);
      return itemRoute(req("PUT", body), { params: Promise.resolve({ id: d, itemId: i }) });
    };
    const [x, y] = deck.items;
    expect((await put(A, { ease: 2.5, ivl: 2, dueDate: "2026-11-28", res: 1 }, deck.id, x.id)).status).toBe(200);
    expect((await put(A, { ease: 2.3, ivl: 0, dueDate: "2026-11-26", res: 2 }, deck.id, y.id)).status).toBe(200);
    expect((await put(A, { ease: 2.5, ivl: 2, dueDate: "2026-11-28", res: 1 }, other.id, other.items[0].id)).status).toBe(200);
    expect((await put(A, { ease: 2.5, ivl: 2, dueDate: "2026-11-28", res: 3 }, deck.id, x.id)).status).toBe(422);
    const read = async (id: string) => (await listAll(A)).find((d) => d.id === id)!.items as unknown as { res?: number; ivl: number; ease: number }[];
    expect((await read(deck.id)).map((i) => i.res)).toEqual([1, 2, undefined]);
    as(B);
    expect((await restartRoute(req("POST"), ctx(deck.id))).status).toBe(404);
    expect((await read(deck.id)).map((i) => i.res)).toEqual([1, 2, undefined]);
    as(A);
    expect((await restartRoute(req("POST"), ctx(deck.id))).status).toBe(200);
    expect((await read(deck.id)).map((i) => [i.res, i.ivl, i.ease])).toEqual([[0, 2, 2.5], [0, 0, 2.3], [0, 0, 2.5]]);
    expect((await read(other.id)).map((i) => i.res)).toEqual([1]);
    expect((await restartRoute(req("POST"), ctx(uuid()))).status).toBe(404);
    expect((await restartRoute(req("POST"), ctx("nope"))).status).toBe(404);
  });
  it("saves where many items of a deck are at once, keeps the result when none is given, and reaches nobody else's deck or items", async () => {
    const deck = await make(A, { items: [card(1), card(2), card(3)] });
    const other = await make(A, { items: [card(4)] });
    const put = (who: string, body: unknown, d = deck.id) => {
      as(who);
      return statesRoute(req("PUT", body), ctx(d));
    };
    const [x, y, z] = deck.items;
    const read = async (id: string) => (await listAll(A)).find((d) => d.id === id)!.items as unknown as { id: string; ivl: number; ease: number; dueDate: string; res?: number }[];
    await (async () => {
      as(A);
      await itemRoute(req("PUT", { ease: 2.5, ivl: 2, dueDate: "2026-11-28", res: 1 }), { params: Promise.resolve({ id: deck.id, itemId: x.id }) });
    })();
    expect((await put(A, { items: [{ id: x.id, ease: 2.4, ivl: 3, dueDate: "2026-12-01" }, { id: y.id, ease: 2.6, ivl: 9, dueDate: "2026-12-02", res: 2 }] })).status).toBe(200);
    const after = await read(deck.id);
    expect(after.find((i) => i.id === x.id)).toMatchObject({ ease: 2.4, ivl: 3, dueDate: "2026-12-01", res: 1 }); // no result sent: the one kept stays
    expect(after.find((i) => i.id === y.id)).toMatchObject({ ease: 2.6, ivl: 9, dueDate: "2026-12-02", res: 2 });
    expect(after.find((i) => i.id === z.id)).toMatchObject({ ivl: 0, dueDate: "2026-11-26" }); // not named: untouched
    expect((await put(A, { items: [{ id: other.items[0].id, ease: 2.9, ivl: 40, dueDate: "2027-01-01" }] })).status).toBe(200);
    expect((await read(other.id))[0]).toMatchObject({ ivl: 0 }); // an item of another deck is not reached through this one
    expect((await put(A, { items: [] })).status).toBe(200);
    expect((await put(A, { items: [{ id: x.id, ease: 2.4, ivl: 3, dueDate: "2026-02-30" }] })).status).toBe(404);
    expect((await put(A, { items: [{ id: x.id, ease: 0.1, ivl: 3, dueDate: "2026-12-01" }] })).status).toBe(422);
    expect((await put(A, { items: [{ id: "nope", ease: 2.4, ivl: 3, dueDate: "2026-12-01" }] })).status).toBe(422);
    expect((await put(B, { items: [{ id: x.id, ease: 2.4, ivl: 99, dueDate: "2026-12-01" }] })).status).toBe(404);
    expect((await read(deck.id)).find((i) => i.id === x.id)?.ivl).toBe(3);
    expect((await put(A, { items: [] }, uuid())).status).toBe(404);
  });
  it("pauses a deck, with or without a last day, and resumes it; a pause is the deck's own and another person cannot make one", async () => {
    const deck = await make(A);
    expect(deck).toMatchObject({ paused: false, pausedUntil: null });
    const patch = async (who: string, body: unknown, id = deck.id) => {
      as(who);
      return PATCH(req("PATCH", body), ctx(id));
    };
    expect((await json(await patch(A, { paused: true, pausedUntil: "2026-12-20" }))).deck).toMatchObject({ paused: true, pausedUntil: "2026-12-20" });
    expect((await json(await patch(A, { pausedUntil: "2026-12-25" }))).deck).toMatchObject({ paused: true, pausedUntil: "2026-12-25" });
    expect((await json(await patch(A, { pausedUntil: null }))).deck).toMatchObject({ paused: true, pausedUntil: null });
    expect((await listAll(A)).find((d) => d.id === deck.id)).toMatchObject({ paused: true, pausedUntil: null });
    expect((await patch(A, { paused: true, pausedUntil: "2026-02-30" })).status).toBe(422);
    expect((await patch(B, { paused: false })).status).toBe(404);
    expect((await json(await patch(A, { paused: true, pausedUntil: "2026-12-20" }))).deck.pausedUntil).toBe("2026-12-20");
    expect((await json(await patch(A, { paused: false }))).deck).toMatchObject({ paused: false, pausedUntil: null });
  });
  it("makes a deck that is already paused (a deck made on another device)", async () => {
    const made = await make(A, { paused: true, pausedUntil: "2026-12-20" });
    expect(made).toMatchObject({ paused: true, pausedUntil: "2026-12-20" });
  });
  it("deletes a deck and its items for good", async () => {
    const deck = await make(A);
    as(A);
    expect((await DELETE(req("DELETE"), ctx(deck.id))).status).toBe(200);
    expect((await DELETE(req("DELETE"), ctx(deck.id))).status).toBe(404);
    expect((await listAll(A)).map((d) => d.id)).not.toContain(deck.id);
  });
  it("wipes a deck deleted long ago when the daily clean-up runs, and keeps a recent one", async () => {
    const old = await make(A, { title: "Xóa từ lâu" });
    const fresh = await make(A, { title: "Vừa xóa" });
    as(A);
    for (const d of [old, fresh]) {
      await archive("deck", d.id, "archive");
      await archive("deck", d.id, "delete");
    }
    await t.asOwner();
    await t.raw.execute(`update decks set deleted_at = now() - interval '2 days' where id = '${old.id}'` as never);
    await t.asApp();
    const { purgeDeleted } = await import("@/db/repos/archive");
    expect(await purgeDeleted(t.db)).toBeGreaterThanOrEqual(1);
    const left = (await listAll(A)).map((d) => d.id);
    expect(left).not.toContain(old.id);
    expect(left).toContain(fresh.id);
  });
});

describe("a subject and what uses it", () => {
  it("is kept by a deck: it cannot be deleted while a deck uses it, and counts it", async () => {
    const id = await subject(A, "Môn có bộ thẻ");
    await make(A, { subjectId: id });
    expect((await subjectsRepo.listSubjects(t.db, A)).find((s) => s.id === id)?.usage.decks).toBe(1);
    expect(await subjectsRepo.deleteSubject(t.db, A, id)).toEqual(expect.objectContaining({ ok: false }));
  });
});

describe("import (owner only)", () => {
  it("brings decks in with new ids, items, schedules, archive and delete times, and a subject that is not theirs becomes none", async () => {
    const mine = await subject(A, "Môn nhập bộ thẻ");
    const theirs = await subject(B, "Môn của B khi nhập");
    as(A);
    const res = await importRoute(
      req("POST", {
        decks: [
          { localId: "d1", subjectId: mine, title: "Một", kind: "cards", items: [card(1, { id: "d1-1", ivl: 3, dueDate: "2026-12-01" }), card(2, { id: "old-2" })], lastAt: "2026-11-20T00:00:00.000Z" },
          { localId: "d3", subjectId: "old-local-subject", title: "Ba", kind: "cards", items: [] },
          { localId: "d2", subjectId: theirs, title: "Hai", kind: "quiz", items: [quiz(1)], archivedAt: "2026-11-25T01:00:00.000Z" },
        ],
      }, "https://nexus.test/api/decks/import"),
    );
    expect(res.status).toBe(200);
    const ids = (await json(res)).decks as { localId: string; id: string }[];
    expect(ids.map((i) => i.localId)).toEqual(["d1", "d3", "d2"]);
    const all = await listAll(A);
    expect(all.find((d) => d.id === ids[0].id)).toMatchObject({ title: "Một", subjectId: mine, lastAt: "2026-11-20T00:00:00.000Z" });
    expect(all.find((d) => d.id === ids[0].id)?.items[0]).toMatchObject({ ivl: 3, dueDate: "2026-12-01" });
    expect(all.find((d) => d.id === ids[1].id)).toMatchObject({ title: "Ba", subjectId: null });
    expect(all.find((d) => d.id === ids[2].id)).toMatchObject({ subjectId: null, kind: "quiz" });
    expect(all.find((d) => d.id === ids[2].id)?.archivedAt).toBeTruthy();
    expect(all.find((d) => d.id === ids[0].id)?.items.every((i) => /^[0-9a-f]{8}-/.test(i.id))).toBe(true);
    as(B);
    expect((await importRoute(req("POST", { decks: [] }, "https://nexus.test/api/decks/import"))).status).toBe(403);
    as(A);
    expect((await importRoute(req("POST", { decks: Array.from({ length: 51 }, (_, i) => ({ localId: `${i}`, subjectId: null, title: "x", kind: "cards", items: [] })) }, "https://nexus.test/api/decks/import"))).status).toBe(422);
  });
});

describe("review numbers (Tiến độ)", () => {
  const today = new Date().toISOString().slice(0, 10);
  const put = (who: string, body: unknown) => {
    as(who);
    return logPut(req("PUT", body, "https://nexus.test/api/learn/log"));
  };
  const entries = async (who: string) => {
    as(who);
    return (await json(await logGet(req("GET", undefined, "https://nexus.test/api/learn/log")))).entries as { day: string; subjectId: string | null; n: number; right: number }[];
  };
  it("sets what was reviewed per day and subject, replaces it, and removes it with 0", async () => {
    const C = await upsertUser(t.db, { email: "lc@example.com", name: "C" });
    EMAIL[C] = "lc@example.com";
    const s = await subject(C, "Môn ôn tập");
    expect((await put(C, { day: today, subjectId: s, n: 5, right: 3 })).status).toBe(200);
    expect((await put(C, { day: today, subjectId: null, n: 2, right: 2 })).status).toBe(200);
    expect(await entries(C)).toEqual(expect.arrayContaining([{ day: today, subjectId: s, n: 5, right: 3, fresh: 0 }, { day: today, subjectId: null, n: 2, right: 2, fresh: 0 }]));
    expect((await put(C, { day: today, subjectId: s, n: 7, right: 6 })).status).toBe(200);
    expect((await entries(C)).filter((e) => e.subjectId === s)).toEqual([{ day: today, subjectId: s, n: 7, right: 6, fresh: 0 }]);
    expect((await put(C, { day: today, subjectId: s, n: 0, right: 0 })).status).toBe(200);
    expect((await entries(C)).filter((e) => e.subjectId === s)).toEqual([]);
    expect((await entries(C)).filter((e) => e.subjectId === null)).toHaveLength(1); // one row for "no subject", never two
  });
  it("keeps how many of the answers were on new items, and a later change without it puts it back to 0", async () => {
    const C = await upsertUser(t.db, { email: "lf@example.com", name: "F" });
    EMAIL[C] = "lf@example.com";
    expect((await put(C, { day: today, subjectId: null, n: 12, right: 9, fresh: 5 })).status).toBe(200);
    expect((await entries(C))[0]).toEqual({ day: today, subjectId: null, n: 12, right: 9, fresh: 5 });
    expect((await put(C, { day: today, subjectId: null, n: 12, right: 9, fresh: 13 })).status).toBe(422);
    expect((await put(C, { day: today, subjectId: null, n: 12, right: 9, fresh: -1 })).status).toBe(422);
    expect(((await entries(C))[0] as { fresh?: number }).fresh).toBe(5);
    expect((await put(C, { day: today, subjectId: null, n: 13, right: 10 })).status).toBe(200);
    expect((await entries(C))[0]).toEqual({ day: today, subjectId: null, n: 13, right: 10, fresh: 0 });
  });
  it("refuses numbers that do not fit and a subject that is not the person's, and shows nobody else's", async () => {
    const theirs = await subject(B, "Môn của B ôn tập");
    expect((await put(A, { day: today, subjectId: null, n: 2, right: 3 })).status).toBe(422);
    expect((await put(A, { day: "2026-02-30", subjectId: null, n: 1, right: 1 })).status).toBe(404);
    expect((await put(A, { day: "26/11", subjectId: null, n: 1, right: 1 })).status).toBe(422);
    expect((await put(A, { day: today, subjectId: theirs, n: 1, right: 1 })).status).toBe(404);
    expect((await put(B, { day: today, subjectId: theirs, n: 4, right: 4 })).status).toBe(200);
    expect((await entries(A)).some((e) => e.subjectId === theirs)).toBe(false);
  });
  it("brings the owner's numbers in, once, skipping a day it cannot take", async () => {
    const s = await subject(A, "Môn nhập số liệu");
    as(A);
    const res = await importLogRoute(req("POST", { entries: [{ day: "2026-11-20", subjectId: s, n: 10, right: 8 }, { day: "2026-11-21", subjectId: null, n: 3, right: 5 }] }, "https://nexus.test/api/learn/log/import"));
    expect((await json(res)).saved).toBe(1);
    as(B);
    expect((await importLogRoute(req("POST", { entries: [] }, "https://nexus.test/api/learn/log/import"))).status).toBe(403);
  });
});

describe("documents", () => {
  const create = async (who: string, body: Record<string, unknown> = {}) => {
    as(who);
    return documentsPost(req("POST", { name: "Đề cương.pdf", size: 1000, type: "application/pdf", subjectId: null, ...body }, "https://nexus.test/api/documents"));
  };
  const complete = (who: string, id: string) => {
    as(who);
    return completeRoute(req("POST", undefined, "https://nexus.test/api/documents"), ctx(id));
  };
  it("starts an upload with a signed address under the person's own folder, and lists it only once it has arrived", async () => {
    const res = await create(A, { id: uuid() });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.document).toMatchObject({ name: "Đề cương.pdf", ext: "PDF", status: "uploading", hasFile: false });
    expect(body.upload.method).toBe("PUT");
    expect(body.upload.headers).toEqual({ "Content-Type": "application/pdf" });
    expect(body.upload.url).toContain(`/put/u/${A}/${body.document.id}/`);
    expect(body.upload.url).toContain("size=1000");
    as(A);
    expect((await json(await documentsGet(req("GET")))).documents.some((d: { id: string }) => d.id === body.document.id)).toBe(false);
    files.set(`u/${A}/${body.document.id}/${"__.pdf"}`, 1000);
    files.clear();
    const key = new URL(body.upload.url).pathname.replace("/put/", "");
    files.set(key, 1000);
    const done = await complete(A, body.document.id);
    expect(done.status).toBe(200);
    expect((await json(done)).document).toMatchObject({ status: "ready", hasFile: true, sizeBytes: 1000 });
    as(A);
    expect((await json(await documentsGet(req("GET")))).documents.map((d: { id: string }) => d.id)).toContain(body.document.id);
  });
  it("names the type of image files and keeps the file name safe", async () => {
    const res = await json(await create(A, { name: "../../etc/Ảnh bài giảng.PNG", type: "image/png" }));
    expect(res.document.ext).toBe("ẢNH");
    expect(res.upload.url).not.toContain("..");
    expect(res.upload.url).toContain(`/put/u/${A}/`);
  });
  it("refuses a type that is not allowed, a file that is too big, an empty name, and a size that is missing", async () => {
    expect((await create(A, { name: "virus.exe" })).status).toBe(422);
    expect((await create(A, { name: "khong-co-duoi" })).status).toBe(422);
    expect((await create(A, { size: 21 * 1024 * 1024 })).status).toBe(422);
    expect((await create(A, { name: "   " })).status).toBe(422);
    expect((await create(A, { size: 0 })).status).toBe(422);
  });
  it("answers 503 while the file storage is not set up", async () => {
    setObjectStoreForTests(null);
    const before = { id: process.env.R2_ACCOUNT_ID, bucket: process.env.R2_BUCKET };
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_BUCKET;
    try {
      const res = await create(A);
      expect(res.status).toBe(503);
      expect((await json(res)).error.message).toContain("tải tệp");
    } finally {
      setObjectStoreForTests(store);
      if (before.id) process.env.R2_ACCOUNT_ID = before.id;
      if (before.bucket) process.env.R2_BUCKET = before.bucket;
    }
  });
  it("removes the document when the file did not arrive, or is bigger than it said", async () => {
    const missing = await json(await create(A));
    expect((await complete(A, missing.document.id)).status).toBe(422);
    const big = await json(await create(A));
    files.set(new URL(big.upload.url).pathname.replace("/put/", ""), 30 * 1024 * 1024);
    expect((await complete(A, big.document.id)).status).toBe(422);
    expect(removed.length).toBeGreaterThanOrEqual(1);
    as(A);
    expect((await complete(A, big.document.id)).status).toBe(404);
  });
  it("gives a signed address to open a document only to its owner, and only when the file is there", async () => {
    const made = await json(await create(A, { name: "Bài giảng.pdf" }));
    const key = new URL(made.upload.url).pathname.replace("/put/", "");
    const open = (who: string, id: string) => {
      as(who);
      return urlRoute(req("GET", undefined, "https://nexus.test/api/documents"), ctx(id));
    };
    expect((await open(A, made.document.id)).status).toBe(404); // still uploading
    files.set(key, 1000);
    await complete(A, made.document.id);
    const ok = await open(A, made.document.id);
    expect(ok.status).toBe(200);
    expect((await json(ok)).url).toContain(`/get/${key}`);
    expect((await open(B, made.document.id)).status).toBe(404);
    expect((await open(A, "nope")).status).toBe(404);
  });
  it("removes a document and its file, and only for its owner", async () => {
    const made = await json(await create(A));
    const key = new URL(made.upload.url).pathname.replace("/put/", "");
    files.set(key, 1000);
    await complete(A, made.document.id);
    as(B);
    expect((await deleteDocumentRoute(req("DELETE"), ctx(made.document.id))).status).toBe(404);
    as(A);
    expect((await deleteDocumentRoute(req("DELETE"), ctx(made.document.id))).status).toBe(200);
    expect(files.has(key)).toBe(false);
    expect((await deleteDocumentRoute(req("DELETE"), ctx(made.document.id))).status).toBe(404);
  });
  it("brings the documents noted down in the owner's browser in, with no file, owner only", async () => {
    as(A);
    const res = await importDocumentsRoute(req("POST", { documents: [{ localId: "f1", name: "Đề cương cũ.pdf", ext: "PDF", subjectId: null, addedAt: "2026-11-20T00:00:00.000Z" }] }, "https://nexus.test/api/documents/import"));
    expect(res.status).toBe(200);
    as(A);
    const list = (await json(await documentsGet(req("GET")))).documents as { name: string; status: string; hasFile: boolean }[];
    expect(list.find((d) => d.name === "Đề cương cũ.pdf")).toMatchObject({ status: "nofile", hasFile: false });
    as(B);
    expect((await importDocumentsRoute(req("POST", { documents: [] }, "https://nexus.test/api/documents/import"))).status).toBe(403);
  });
  it("keeps one person to 200 MB and 100 documents in all, says how much is used, and frees the space when a document is removed", async () => {
    const D = await upsertUser(t.db, { email: "ld@example.com", name: "D" });
    EMAIL[D] = "ld@example.com";
    const MB = 1024 * 1024;
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) {
      const res = await create(D, { name: `lon-${i}.pdf`, size: 20 * MB });
      expect(res.status, `file ${i}`).toBe(201);
      ids.push((await json(res)).document.id);
    }
    const refused = await create(D, { name: "them.pdf", size: 1 });
    expect(refused.status).toBe(422);
    const message = (await json(refused)).error.message as string;
    expect(message).toMatch(/200 MB/);
    expect(message).toMatch(/xóa bớt/);
    as(D);
    expect((await deleteDocumentRoute(req("DELETE"), ctx(ids[0]))).status).toBe(200);
    expect((await create(D, { name: "vua-du.pdf", size: 20 * MB })).status).toBe(201);
    expect((await create(D, { name: "qua.pdf", size: 1 })).status).toBe(422);
  });
  it("does not count an upload that never finished once it is an hour old", async () => {
    const E = await upsertUser(t.db, { email: "le@example.com", name: "E" });
    EMAIL[E] = "le@example.com";
    const MB = 1024 * 1024;
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) ids.push((await json(await create(E, { name: `dang-${i}.pdf`, size: 20 * MB }))).document.id);
    expect((await create(E, { name: "chan.pdf", size: 20 * MB })).status).toBe(422);
    await t.asOwner();
    await t.raw.execute(`update documents set created_at = now() - interval '2 hours' where user_id = '${E}'` as never);
    await t.asApp();
    expect((await create(E, { name: "duoc.pdf", size: 20 * MB })).status).toBe(201);
  });
  it("allows at most 100 documents, however small", async () => {
    const F = await upsertUser(t.db, { email: "lf@example.com", name: "F" });
    EMAIL[F] = "lf@example.com";
    for (let i = 0; i < 100; i++) expect((await create(F, { name: `nho-${i}.pdf`, size: 10 })).status, `doc ${i}`).toBe(201);
    const refused = await create(F, { name: "101.pdf", size: 10 });
    expect(refused.status).toBe(422);
    expect((await json(refused)).error.message).toMatch(/100 tài liệu/);
  });
  it("is kept by a document: the subject cannot be deleted while one uses it", async () => {
    const id = await subject(A, "Môn có tài liệu");
    await create(A, { subjectId: id });
    expect((await subjectsRepo.listSubjects(t.db, A)).find((s) => s.id === id)?.usage.documents).toBe(1);
    expect(await subjectsRepo.deleteSubject(t.db, A, id)).toEqual(expect.objectContaining({ ok: false }));
  });
});

describe("cards and questions of a deck that exists (the editor)", () => {
  const add = (who: string, deckId: string, body: Record<string, unknown>) => {
    as(who);
    return itemAdd(req("POST", body), ctx(deckId));
  };
  const patch = (who: string, deckId: string, itemId: string, body: Record<string, unknown>) => {
    as(who);
    return itemPatch(req("PATCH", body), { params: Promise.resolve({ id: deckId, itemId }) });
  };
  const del = (who: string, deckId: string, itemId: string) => {
    as(who);
    return itemDelete(req("DELETE"), { params: Promise.resolve({ id: deckId, itemId }) });
  };
  const fresh = (n: number, over: Record<string, unknown> = {}) => ({ id: uuid(), q: `Mới ${n}?`, a: `Đáp ${n}`, ease: 2.5, ivl: 0, dueDate: "2026-11-27", ...over });
  const itemsOf = async (who: string, id: string) => (await listAll(who)).find((d) => d.id === id)!.items;

  it("adds a card at the end with the id the browser sent, and the deck lists it", async () => {
    const deck = await make(A, { items: [card(1), card(2)] });
    const item = fresh(3);
    const res = await add(A, deck.id, item);
    expect(res.status).toBe(201);
    expect((await json(res)).item).toMatchObject({ id: item.id, q: "Mới 3?", a: "Đáp 3" });
    expect((await itemsOf(A, deck.id)).map((i) => i.q)).toEqual(["Câu 1?", "Câu 2?", "Mới 3?"]);
    expect((await add(A, deck.id, item)).status).toBe(409); // the same id again
  });
  it("keeps cards without options and questions with options and a right answer", async () => {
    const cards = await make(A, { items: [card(1)] });
    expect((await add(A, cards.id, fresh(2, { opts: ["a", "b"], ans: 0 }))).status).toBe(422);
    const quizDeck = await make(A, { kind: "quiz", items: [quiz(1)] });
    expect((await add(A, quizDeck.id, fresh(2))).status).toBe(422); // a question needs options
    const ok = await add(A, quizDeck.id, fresh(3, { opts: ["a", "b", "c", "d"], ans: 2, ex: "vì" }));
    expect(ok.status).toBe(201);
    expect((await json(ok)).item).toMatchObject({ opts: ["a", "b", "c", "d"], ans: 2, ex: "vì" });
    expect((await add(A, quizDeck.id, fresh(4, { opts: ["a", "b"], ans: 5 }))).status).toBe(422);
  });
  it("changes what is written and leaves the schedule alone; an empty explanation takes it away", async () => {
    const deck = await make(A, { items: [card(1, { ex: "ghi chú" })] });
    const id = deck.items[0].id;
    await (async () => {
      as(A);
      await itemRoute(req("PUT", { ease: 2.1, ivl: 6, dueDate: "2026-12-05" }), { params: Promise.resolve({ id: deck.id, itemId: id }) });
    })();
    const res = await patch(A, deck.id, id, { q: "Đã sửa?", a: "Câu trả lời mới" });
    expect(res.status).toBe(200);
    expect((await json(res)).item).toMatchObject({ q: "Đã sửa?", a: "Câu trả lời mới", ex: "ghi chú", ease: 2.1, ivl: 6, dueDate: "2026-12-05" });
    expect((await json(await patch(A, deck.id, id, { ex: "" }))).item.ex).toBeUndefined();
    expect((await patch(A, deck.id, id, {})).status).toBe(422);
  });
  it("checks a change to the options of a question against the answer", async () => {
    const deck = await make(A, { kind: "quiz", items: [quiz(1)] });
    const id = deck.items[0].id;
    expect((await patch(A, deck.id, id, { opts: ["x", "y", "z"], ans: 2 })).status).toBe(200);
    expect((await patch(A, deck.id, id, { opts: ["x", "y"] })).status).toBe(422); // the answer is still option 3, which is gone
    expect((await patch(A, deck.id, id, { opts: ["x"], ans: 0 })).status).toBe(422); // a question needs at least two options
    expect((await patch(A, deck.id, id, { ans: 7 })).status).toBe(422);
    expect((await itemsOf(A, deck.id))[0]).toMatchObject({ opts: ["x", "y", "z"], ans: 2 });
  });
  it("takes a card out, once", async () => {
    const deck = await make(A, { items: [card(1), card(2), card(3)] });
    expect((await del(A, deck.id, deck.items[1].id)).status).toBe(200);
    expect((await itemsOf(A, deck.id)).map((i) => i.q)).toEqual(["Câu 1?", "Câu 3?"]);
    expect((await del(A, deck.id, deck.items[1].id)).status).toBe(404);
  });
  it("allows at most 500 items in a deck", async () => {
    const deck = await make(A, { items: Array.from({ length: 500 }, (_, i) => card(i)) });
    const res = await add(A, deck.id, fresh(501));
    expect(res.status).toBe(422);
    expect((await json(res)).error.message).toContain("quá nhiều");
  });
  it("answers not found for somebody else's deck and items, a deck put away, and bad ids", async () => {
    const deck = await make(A, { items: [card(1)] });
    expect((await add(B, deck.id, fresh(2))).status).toBe(404);
    expect((await patch(B, deck.id, deck.items[0].id, { q: "hack" })).status).toBe(404);
    expect((await del(B, deck.id, deck.items[0].id)).status).toBe(404);
    expect((await itemsOf(A, deck.id))[0].q).toBe("Câu 1?");
    as(A);
    await archive("deck", deck.id, "archive");
    expect((await add(A, deck.id, fresh(3))).status).toBe(404);
    expect((await add(A, "nope", fresh(3))).status).toBe(404);
    expect((await del(A, deck.id, "nope")).status).toBe(404);
  });
  it("refuses a change from another site", async () => {
    const deck = await make(A, { items: [card(1)] });
    as(A);
    const res = await itemAdd(new Request("https://nexus.test/x", { method: "POST", headers: { host: "nexus.test", origin: "https://evil.test", "content-type": "application/json" }, body: JSON.stringify(fresh(2)) }), ctx(deck.id));
    expect(res.status).toBe(403);
  });
});
