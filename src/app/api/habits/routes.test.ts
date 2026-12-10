import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { POST as archiveRoute } from "@/app/api/archive/[type]/[id]/[action]/route";
import { PUT as logRoute } from "@/app/api/habits/[id]/logs/[day]/route";
import { DELETE, PATCH } from "@/app/api/habits/[id]/route";
import { POST as importRoute } from "@/app/api/habits/import/route";
import { GET, POST } from "@/app/api/habits/route";
import { GET as streakGet, PUT as streakPut } from "@/app/api/streak/route";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { INITIAL_STREAK } from "@/lib/streak";

let t: TestDb;
let A: string;
let B: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "ha@example.com", name: "A" });
  B = await upsertUser(t.db, { email: "hb@example.com", name: "B" });
  EMAIL[A] = "ha@example.com";
  EMAIL[B] = "hb@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  dbRef.configured = true;
  process.env.OWNER_EMAIL = "ha@example.com";
  as(A);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] ?? `${id}@example.com` } } : null);
const req = (method: string, body?: unknown, url = "https://nexus.test/api/habits", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const uuid = () => crypto.randomUUID();

type Habit = { id: string; name: string; color: string; days: number[]; target: number; unit: string; step: number; log: Record<string, number>; archivedAt?: string; deletedAt?: string };
const make = async (who: string, body: Record<string, unknown> = {}): Promise<Habit> => {
  as(who);
  const res = await POST(req("POST", { name: "Đọc sách", ...body }));
  expect(res.status, JSON.stringify(body)).toBe(201);
  return (await json(res)).habit;
};
const listAll = async (who: string, scope = "all"): Promise<Habit[]> => {
  as(who);
  return (await json(await GET(req("GET", undefined, `https://nexus.test/api/habits?scope=${scope}`)))).habits;
};
const log = (who: string, id: string, day: string, value: number) => {
  as(who);
  return logRoute(req("PUT", { value }, "https://nexus.test/api/habits"), { params: Promise.resolve({ id, day }) });
};
const archive = (type: string, id: string, action: string) => archiveRoute(req("POST", undefined, "https://nexus.test/api/archive"), { params: Promise.resolve({ type, id, action }) });

describe("every habit route", () => {
  it("answers 401 without a session", async () => {
    as(null);
    const id = uuid();
    for (const call of [
      () => GET(req("GET")),
      () => POST(req("POST", {})),
      () => PATCH(req("PATCH", { name: "x" }), ctx(id)),
      () => DELETE(req("DELETE"), ctx(id)),
      () => logRoute(req("PUT", { value: 1 }), { params: Promise.resolve({ id, day: "2026-11-26" }) }),
      () => importRoute(req("POST", { habits: [] })),
      () => streakGet(req("GET")),
      () => streakPut(req("PUT", INITIAL_STREAK)),
    ]) {
      expect((await call()).status).toBe(401);
    }
  });
  it("answers 503 without a database, and 403 for a change from another site", async () => {
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await POST(req("POST", { name: "x" }, undefined, { origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("create", () => {
  it("makes a habit with the defaults, the id the browser sent and the history it already has", async () => {
    const id = uuid();
    const habit = await make(A, { id, name: "Uống nước", color: "#3a8a5a", days: [4, 0, 2], target: 8, unit: "ly", log: { "2026-11-24": 8, "2026-11-25": 3 } });
    expect(habit).toMatchObject({ id, name: "Uống nước", color: "#3a8a5a", days: [0, 2, 4], target: 8, unit: "ly", log: { "2026-11-24": 8, "2026-11-25": 3 } });
    expect(await make(A, {})).toMatchObject({ days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {} });
  });
  it("forgets the unit of a habit that is ticked, not counted", async () => {
    expect((await make(A, { target: 0, unit: "ly" })).unit).toBe("");
  });
  it("keeps the step of a habit counted in steps (2000 ml in steps of 500 ml is 4 steps), and is 1 without one", async () => {
    expect(await make(A, { target: 4, unit: "ml", step: 500 })).toMatchObject({ target: 4, unit: "ml", step: 500 });
    expect((await make(A, { target: 8, unit: "ly" })).step).toBe(1);
    expect((await make(A, { target: 0, step: 500 })).step).toBe(1);
  });
  it("refuses what does not fit, naming the field", async () => {
    as(A);
    const field = async (body: unknown) => Object.keys((await json(await POST(req("POST", body)))).error.fields ?? {}).map((k) => k.split(".")[0]);
    expect(await field({ color: "red" })).toContain("color");
    expect(await field({ days: [] })).toContain("days");
    expect(await field({ days: [7] })).toContain("days");
    expect(await field({ days: [1, 1] })).toContain("days");
    expect(await field({ target: 100 })).toContain("target");
    expect(await field({ target: 1.5 })).toContain("target");
    expect(await field({ unit: "x".repeat(13) })).toContain("unit");
    expect(await field({ step: 0 })).toContain("step");
    expect(await field({ step: 10_001 })).toContain("step");
    expect(await field({ name: "x".repeat(101) })).toContain("name");
    expect(await field({ id: "h1" })).toContain("id");
    expect(await field({ log: { "26/11/2026": 1 } })).toContain("log");
    expect(await field({ log: { "2026-11-26": 0 } })).toContain("log");
  });
  it("answers 409 for an id that is already used, by anybody", async () => {
    const id = uuid();
    await make(A, { id });
    as(A);
    expect((await POST(req("POST", { id }))).status).toBe(409);
    as(B);
    expect((await POST(req("POST", { id }))).status).toBe(409);
  });
  it("ignores a day that is not a real date in the history", async () => {
    expect((await make(A, { log: { "2026-02-30": 1, "2026-02-28": 1 } })).log).toEqual({ "2026-02-28": 1 });
  });
});

describe("list", () => {
  it("shows only the person's own habits, with their history", async () => {
    const mine = await make(A, { name: "Chỉ của A", log: { "2026-11-25": 1 } });
    expect((await listAll(B)).map((h) => h.id)).not.toContain(mine.id);
    expect((await listAll(A)).find((h) => h.id === mine.id)?.log).toEqual({ "2026-11-25": 1 });
  });
  it("hides archived and deleted habits unless asked, and says when they were put away", async () => {
    const live = await make(A, { name: "Đang dùng" });
    const away = await make(A, { name: "Đã cất" });
    as(A);
    await archive("habit", away.id, "archive");
    expect((await listAll(A, "live")).map((h) => h.id)).toEqual(expect.arrayContaining([live.id]));
    expect((await listAll(A, "live")).map((h) => h.id)).not.toContain(away.id);
    expect((await listAll(A)).find((h) => h.id === away.id)?.archivedAt).toBeTruthy();
    as(A);
    await archive("habit", away.id, "delete");
    expect((await listAll(A)).find((h) => h.id === away.id)?.deletedAt).toBeTruthy();
  });
});

describe("change", () => {
  it("changes only the fields sent, and clears the unit when the habit is no longer counted", async () => {
    const habit = await make(A, { name: "Cũ", target: 8, unit: "ly", days: [0, 1] });
    as(A);
    const res = await PATCH(req("PATCH", { name: "Mới" }), ctx(habit.id));
    expect((await json(res)).habit).toMatchObject({ name: "Mới", target: 8, unit: "ly", days: [0, 1] });
    as(A);
    expect((await json(await PATCH(req("PATCH", { target: 0 }), ctx(habit.id)))).habit).toMatchObject({ target: 0, unit: "" });
  });
  it("changes the step, and puts it back to 1 when the habit is no longer counted", async () => {
    const habit = await make(A, { target: 4, unit: "ml", step: 500 });
    as(A);
    expect((await json(await PATCH(req("PATCH", { step: 250, target: 8 }), ctx(habit.id)))).habit).toMatchObject({ target: 8, step: 250, unit: "ml" });
    as(A);
    expect((await json(await PATCH(req("PATCH", { target: 0 }), ctx(habit.id)))).habit).toMatchObject({ target: 0, step: 1 });
  });
  it("refuses an empty change, answers 404 for another person's habit, and 404 for a bad id", async () => {
    const habit = await make(A);
    as(A);
    expect((await PATCH(req("PATCH", {}), ctx(habit.id))).status).toBe(422);
    as(B);
    expect((await PATCH(req("PATCH", { name: "hack" }), ctx(habit.id))).status).toBe(404);
    expect((await DELETE(req("DELETE"), ctx(habit.id))).status).toBe(404);
    expect((await PATCH(req("PATCH", { name: "x" }), ctx("nope"))).status).toBe(404);
  });
  it("deletes a habit and its history for good", async () => {
    const habit = await make(A, { log: { "2026-11-25": 1 } });
    as(A);
    expect((await DELETE(req("DELETE"), ctx(habit.id))).status).toBe(200);
    expect((await DELETE(req("DELETE"), ctx(habit.id))).status).toBe(404);
    expect((await listAll(A)).map((h) => h.id)).not.toContain(habit.id);
  });
});

describe("the history of a habit", () => {
  it("records any day, also an old one, changes it, and clears it with 0", async () => {
    const habit = await make(A, { target: 8, unit: "ly" });
    expect((await log(A, habit.id, "2024-01-15", 8)).status).toBe(200);
    expect((await log(A, habit.id, "2026-11-26", 3)).status).toBe(200);
    expect((await log(A, habit.id, "2026-11-26", 5)).status).toBe(200);
    expect((await listAll(A)).find((h) => h.id === habit.id)?.log).toEqual({ "2024-01-15": 8, "2026-11-26": 5 });
    expect((await log(A, habit.id, "2026-11-26", 0)).status).toBe(200);
    expect((await listAll(A)).find((h) => h.id === habit.id)?.log).toEqual({ "2024-01-15": 8 });
  });
  it("refuses a bad value, answers 404 for a day that is not a date, and never reaches another person's habit", async () => {
    const habit = await make(A);
    expect((await log(A, habit.id, "2026-11-26", -1)).status).toBe(422);
    expect((await log(A, habit.id, "2026-11-26", 1.5)).status).toBe(422);
    expect((await log(A, habit.id, "2026-02-30", 1)).status).toBe(404);
    expect((await log(A, habit.id, "yesterday", 1)).status).toBe(404);
    expect((await log(B, habit.id, "2026-11-26", 1)).status).toBe(404);
    expect((await listAll(A)).find((h) => h.id === habit.id)?.log).toEqual({});
  });
  it("keeps the history of a habit that is only put away", async () => {
    const habit = await make(A, { log: { "2026-11-25": 1 } });
    as(A);
    await archive("habit", habit.id, "archive");
    expect((await listAll(A)).find((h) => h.id === habit.id)?.log).toEqual({ "2026-11-25": 1 });
    as(A);
    await archive("habit", habit.id, "restore");
    expect((await listAll(A, "live")).find((h) => h.id === habit.id)?.log).toEqual({ "2026-11-25": 1 });
  });
});

describe("import (owner only)", () => {
  const item = (localId: string, over: Record<string, unknown> = {}) => ({ localId, name: localId, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {}, ...over });
  it("brings habits in with new ids and their whole history, and answers 403 for anybody else", async () => {
    as(A);
    const res = await importRoute(
      req("POST", { habits: [item("h1", { log: { "2026-11-24": 1, "2026-11-25": 1 } }), item("h2", { target: 8, unit: "ly", log: { "2026-11-25": 8 }, archivedAt: "2026-11-25T01:00:00.000Z" }), item("h3", { archivedAt: "2026-11-25T01:00:00.000Z", deletedAt: "2026-11-25T02:00:00.000Z" })] }, "https://nexus.test/api/habits/import"),
    );
    expect(res.status).toBe(200);
    const ids = (await json(res)).habits as { localId: string; id: string }[];
    expect(ids.map((i) => i.localId)).toEqual(["h1", "h2", "h3"]);
    const all = await listAll(A);
    const byName = (n: string) => all.find((h) => h.name === n)!;
    expect(byName("h1")).toMatchObject({ id: ids[0].id, log: { "2026-11-24": 1, "2026-11-25": 1 } });
    expect(byName("h2")).toMatchObject({ target: 8, unit: "ly", log: { "2026-11-25": 8 } });
    expect(byName("h2").archivedAt).toBeTruthy();
    expect(byName("h3").deletedAt).toBeTruthy();
    as(B);
    expect((await importRoute(req("POST", { habits: [] }, "https://nexus.test/api/habits/import"))).status).toBe(403);
    as(A);
    expect((await importRoute(req("POST", { habits: Array.from({ length: 101 }, (_, i) => item(`x${i}`)) }, "https://nexus.test/api/habits/import"))).status).toBe(422);
  });
});

describe("the streak", () => {
  const state = (over: Record<string, unknown> = {}) => ({ ...INITIAL_STREAK, count: 5, best: 9, lastCountedDay: "2026-11-25", day: "2026-11-26", todayTaskIds: ["t1", "habit:h1"], history: { "2026-11-25": "done" }, restoreMonth: "2026-11", restoreUsed: 1, pending: null, ...over });
  it("starts empty with no version, saves what the browser computed, and answers with the time", async () => {
    as(A);
    const first = await json(await streakGet(req("GET", undefined, "https://nexus.test/api/streak")));
    expect(first).toEqual({ state: INITIAL_STREAK, updatedAt: null });
    as(A);
    const saved = await streakPut(req("PUT", state(), "https://nexus.test/api/streak"));
    expect(saved.status).toBe(200);
    const { updatedAt } = await json(saved);
    expect(new Date(updatedAt).getTime()).not.toBeNaN();
    as(A);
    expect(await json(await streakGet(req("GET", undefined, "https://nexus.test/api/streak")))).toEqual({ state: state(), updatedAt });
  });
  it("keeps a pending break, replaces the whole state on each save, and keeps each person's own", async () => {
    as(A);
    await streakPut(req("PUT", state({ pending: { k: 2, prev: 7, since: "2026-11-26" } }), "https://nexus.test/api/streak"));
    as(A);
    expect((await json(await streakGet(req("GET", undefined, "https://nexus.test/api/streak")))).state.pending).toEqual({ k: 2, prev: 7, since: "2026-11-26" });
    as(A);
    await streakPut(req("PUT", state({ count: 6, pending: null }), "https://nexus.test/api/streak"));
    as(A);
    const now = (await json(await streakGet(req("GET", undefined, "https://nexus.test/api/streak")))).state;
    expect(now).toMatchObject({ count: 6, pending: null });
    as(B);
    expect((await json(await streakGet(req("GET", undefined, "https://nexus.test/api/streak")))).state).toEqual(INITIAL_STREAK);
  });
  it("refuses a streak that does not fit, naming the field", async () => {
    as(A);
    const field = async (body: unknown) => Object.keys((await json(await streakPut(req("PUT", body, "https://nexus.test/api/streak")))).error.fields ?? {}).map((k) => k.split(".")[0]);
    expect(await field(state({ count: -1 }))).toContain("count");
    expect(await field(state({ day: "26/11/2026" }))).toContain("day");
    expect(await field(state({ history: { "2026-11-25": "won" } }))).toContain("history");
    expect(await field(state({ todayTaskIds: Array.from({ length: 501 }, () => "x") }))).toContain("todayTaskIds");
    expect(await field(state({ pending: { k: 1 } }))).toContain("pending");
    expect(await field({})).toContain("count");
  });
});
