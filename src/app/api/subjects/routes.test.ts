import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE, PATCH } from "@/app/api/subjects/[id]/route";
import { POST as importRoute } from "@/app/api/subjects/import/route";
import { GET, POST } from "@/app/api/subjects/route";
import { SUBJECT_PALETTE } from "@/config/subjects";
import * as plansRepo from "@/db/repos/plans";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let A: string;
let B: string;

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "sa@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "sb@example.com", name: "B" });
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("https://nexus.test/api/subjects", { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();
const make = async (who: string, name: string, extra: Record<string, unknown> = {}) => {
  as(who);
  const res = await POST(req("POST", { name, ...extra }));
  expect(res.status, name).toBe(201);
  return (await json(res)).subject as { id: string; name: string; color: string; archivedAt: string | null };
};

describe("every subjects route", () => {
  it("answers 401 without a session", async () => {
    as(null);
    const id = uuid();
    for (const call of [() => GET(req("GET")), () => POST(req("POST", { name: "x" })), () => PATCH(req("PATCH", { name: "x" }), ctx(id)), () => DELETE(req("DELETE"), ctx(id)), () => importRoute(req("POST", { items: [] }))]) {
      const res = await call();
      expect(res.status).toBe(401);
      expect((await json(res)).error.code).toBe("unauthorized");
    }
  });
  it("answers 503 when there is no database", async () => {
    dbRef.configured = false;
    const res = await GET(req("GET"));
    expect(res.status).toBe(503);
    expect((await json(res)).error.code).toBe("unavailable");
  });
  it("refuses a change from another site", async () => {
    const res = await POST(req("POST", { name: "Từ nơi khác" }, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect((await json(await GET(req("GET")))).subjects.some((s: { name: string }) => s.name === "Từ nơi khác")).toBe(false);
  });
});

describe("list and create", () => {
  it("starts empty and says whose data it is", async () => {
    as(B);
    expect(await json(await GET(req("GET")))).toEqual({ userId: B, subjects: [] });
  });
  it("creates with the id the client already shows, in the palette color in turn, and lists it with its usage", async () => {
    const id = uuid();
    const s = await make(A, "  Toán  rời rạc ", { id });
    expect(s).toMatchObject({ id, name: "Toán rời rạc", color: SUBJECT_PALETTE[0], archivedAt: null });
    as(A);
    const list = await json(await GET(req("GET")));
    expect(list.userId).toBe(A);
    expect(list.subjects).toEqual([expect.objectContaining({ id, name: "Toán rời rạc", usage: { tasks: 0, decks: 0, documents: 0 } })]);
  });
  it("creates without an id too, with a given color or already archived", async () => {
    const s = await make(A, "Có màu", { color: SUBJECT_PALETTE[3], archived: true });
    expect(s.color).toBe(SUBJECT_PALETTE[3]);
    expect(s.archivedAt).toBeTruthy();
    expect(s.id).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("answers 422 with the field for a bad name, id or color, and 409 for a name or id already taken", async () => {
    as(A);
    const bad = async (body: unknown) => POST(req("POST", body));
    const empty = await bad({ name: "   " });
    expect(empty.status).toBe(422);
    expect((await json(empty)).error.fields).toEqual({ name: "Hãy nhập tên môn." });
    expect((await bad({ name: "x".repeat(31) })).status).toBe(422);
    expect((await bad({ name: "cá nhân" })).status).toBe(422);
    const noId = await bad({ name: "Id lạ", id: "p1" });
    expect(noId.status).toBe(422);
    expect((await json(noId)).error.fields).toHaveProperty("id");
    const noColor = await bad({ name: "Màu lạ", color: "#000000" });
    expect((await json(noColor)).error.fields).toHaveProperty("color");
    expect((await bad({})).status).toBe(422); // no name at all: the schema
    expect((await bad({ name: 5 })).status).toBe(422);

    await make(A, "Trùng tên");
    const dup = await bad({ name: "TRÙNG   TÊN" });
    expect(dup.status).toBe(409);
    expect((await json(dup)).error).toMatchObject({ code: "conflict", fields: { name: "Đã có môn trùng tên." } });
  });
  it("does not let two people share an id, and says nothing about whose it is", async () => {
    const id = uuid();
    await make(A, "Của A", { id });
    as(B);
    const res = await POST(req("POST", { name: "Của B", id }));
    expect(res.status).toBe(409);
    expect((await json(res)).error.fields).toEqual({ id: "Mã môn đã được dùng." });
    expect((await json(await GET(req("GET")))).subjects.some((s: { name: string }) => s.name === "Của B")).toBe(false);
  });
  it("lets two people have the same name", async () => {
    await make(A, "Tên chung");
    await make(B, "Tên chung");
  });
});

describe("change and delete", () => {
  it("renames, recolors and archives, together or alone", async () => {
    const s = await make(A, "Đổi nhiều");
    as(A);
    const res = await PATCH(req("PATCH", { name: "Đã đổi", color: SUBJECT_PALETTE[5], archived: true }), ctx(s.id));
    expect(res.status).toBe(200);
    expect((await json(res)).subject).toMatchObject({ name: "Đã đổi", color: SUBJECT_PALETTE[5], archivedAt: expect.any(String) });
    const back = await PATCH(req("PATCH", { archived: false }), ctx(s.id));
    expect((await json(back)).subject.archivedAt).toBeNull();
  });
  it("refuses an empty change, a taken name, a color outside the palette", async () => {
    const s = await make(A, "Một");
    await make(A, "Hai");
    as(A);
    expect((await PATCH(req("PATCH", {}), ctx(s.id))).status).toBe(422);
    const taken = await PATCH(req("PATCH", { name: "hai" }), ctx(s.id));
    expect(taken.status).toBe(409);
    const color = await PATCH(req("PATCH", { color: "#123456" }), ctx(s.id));
    expect(color.status).toBe(422);
    expect((await json(color)).error.fields).toHaveProperty("color");
  });
  it("treats a path that is not a uuid, or another person's subject, as not found", async () => {
    const mine = await make(A, "Riêng của A");
    as(B);
    for (const id of ["p1", "../../etc", mine.id]) {
      expect((await PATCH(req("PATCH", { name: "hack" }), ctx(id))).status, id).toBe(404);
      expect((await DELETE(req("DELETE"), ctx(id))).status, id).toBe(404);
    }
    as(A);
    expect((await json(await GET(req("GET")))).subjects.find((s: { id: string }) => s.id === mine.id).name).toBe("Riêng của A");
  });
  it("deletes an unused subject, and refuses (409) one that a task still uses, whatever the client thinks", async () => {
    const free = await make(A, "Bỏ được");
    const used = await make(A, "Đang dùng");
    await plansRepo.createTask(t.db, A, { title: "t", subjectId: used.id, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] });
    as(A);
    expect((await DELETE(req("DELETE"), ctx(free.id))).status).toBe(200);
    const refused = await DELETE(req("DELETE"), ctx(used.id));
    expect(refused.status).toBe(409);
    expect((await json(refused)).error).toMatchObject({ code: "conflict", message: "Môn đang có dữ liệu. Hãy lưu trữ thay vì xóa." });
    expect((await DELETE(req("DELETE"), ctx(free.id))).status).toBe(404); // already gone
    const list = (await json(await GET(req("GET")))).subjects as { id: string; usage: { tasks: number } }[];
    expect(list.find((s) => s.id === used.id)?.usage).toEqual({ tasks: 1, decks: 0, documents: 0 });
  });
});

describe("importing the subjects of a browser", () => {
  it("makes them, keeping color and archived state, and answers with an id for each name", async () => {
    as(B);
    const res = await importRoute(req("POST", { items: [{ name: "Toán", color: SUBJECT_PALETTE[2] }, { name: "Cũ", archived: true }, { name: "  " }, { name: "cá nhân" }, { name: "Màu lạ", color: "#000000" }] }));
    expect(res.status).toBe(200);
    const out = (await json(res)).subjects as { name: string; id: string | null }[];
    expect(out.map((o) => [o.name, o.id !== null])).toEqual([["Toán", true], ["Cũ", true], ["  ", false], ["cá nhân", false], ["Màu lạ", true]]);
    const list = (await json(await GET(req("GET")))).subjects as { name: string; color: string; archivedAt: string | null }[];
    expect(list.find((s) => s.name === "Toán")?.color).toBe(SUBJECT_PALETTE[2]);
    expect(list.find((s) => s.name === "Cũ")?.archivedAt).toBeTruthy();
    expect(list.find((s) => s.name === "Màu lạ")?.color).not.toBe("#000000"); // a color outside the palette is replaced
  });
  it("is safe to call twice: the same ids come back and nothing is made again", async () => {
    as(A);
    const items = [{ name: "Vật lý nhập" }, { name: "Hóa nhập" }];
    const first = (await json(await importRoute(req("POST", { items })))).subjects as { id: string }[];
    const second = (await json(await importRoute(req("POST", { items: [{ name: "VẬT LÝ NHẬP" }, { name: "hóa nhập" }] })))).subjects as { id: string }[];
    expect(second.map((s) => s.id)).toEqual(first.map((s) => s.id));
    const names = ((await json(await GET(req("GET")))).subjects as { name: string }[]).map((s) => s.name);
    expect(names.filter((n) => /nhập$/i.test(n))).toHaveLength(2);
  });
  it("uses the existing subject when the name is already there", async () => {
    const existing = await make(A, "Có sẵn");
    as(A);
    const out = (await json(await importRoute(req("POST", { items: [{ name: "có sẵn" }] })))).subjects as { id: string }[];
    expect(out[0].id).toBe(existing.id);
  });
  it("only ever touches the caller's subjects", async () => {
    await make(A, "Chỉ của A nhập");
    as(B);
    const out = (await json(await importRoute(req("POST", { items: [{ name: "Chỉ của A nhập" }] })))).subjects as { id: string }[];
    as(A);
    const aId = ((await json(await GET(req("GET")))).subjects as { id: string; name: string }[]).find((s) => s.name === "Chỉ của A nhập")!.id;
    expect(out[0].id).not.toBe(aId);
  });
  it("refuses more than 200 items and a body that is not a list", async () => {
    as(A);
    expect((await importRoute(req("POST", { items: Array.from({ length: 201 }, (_, i) => ({ name: `m${i}` })) }))).status).toBe(422);
    expect((await importRoute(req("POST", { items: "nope" }))).status).toBe(422);
    const raw = new Request("https://nexus.test/api/subjects/import", { method: "POST", headers: { host: "nexus.test" }, body: "{bad json" });
    expect((await importRoute(raw)).status).toBe(400);
  });
});
