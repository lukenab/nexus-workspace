import { sql } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE, GET as STATE, POST } from "@/app/api/admin/device-key/route";
import { GET } from "@/app/api/device/tasks/route";
import { RATE_LIMITS } from "@/config/api";
import { archiveItem } from "@/db/repos/archive";
import { createTask, type TaskInput } from "@/db/repos/plans";
import { saveDeviceKey } from "@/db/repos/device-keys";
import { saveSettings } from "@/db/repos/settings";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";
import { hashDeviceKey, makeDeviceKey } from "@/lib/device-key";

let t: TestDb;
let owner: string;
let guest: string;
const OWNER = "owner@example.com";
const GUEST = "guest@example.com";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  owner = await upsertUser(t.db, { email: OWNER, name: "Owner" });
  guest = await upsertUser(t.db, { email: GUEST, name: "Guest" });
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  process.env.OWNER_EMAIL = OWNER;
  dbRef.configured = true;
  asOwner();
});

const asOwner = () => (session.value = { user: { id: owner, email: OWNER } });
const asGuest = () => (session.value = { user: { id: guest, email: GUEST } });
const req = (method: string, headers: Record<string, string> = {}) => new Request("https://nexus.test/api/x", { method, headers: { host: "nexus.test", ...headers } });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const connect = async () => (await json(await POST(req("POST")))).key as string;
/** What the board asks: a key, no session. */
const ask = (key?: string) => {
  session.value = null;
  return GET(req("GET", key === undefined ? {} : { authorization: `Bearer ${key}` }));
};
const task = (over: Partial<TaskInput>): TaskInput => ({ title: "", subjectId: null, status: "todo", prio: "mid", statusKey: null, prioKey: null, date: "", time: "", remind: null, estimate: null, note: "", star: false, subs: [], links: [], ...over }) as TaskInput;

describe("the key of Mavis", () => {
  it("is only for the owner of the project: 403 for anybody else, 401 without a session", async () => {
    asGuest();
    for (const res of [await STATE(req("GET")), await POST(req("POST")), await DELETE(req("DELETE"))]) expect(res.status).toBe(403);
    session.value = null;
    for (const res of [await STATE(req("GET")), await POST(req("POST")), await DELETE(req("DELETE"))]) expect(res.status).toBe(401);
  });
  it("cannot be made or removed from another site", async () => {
    expect((await POST(req("POST", { origin: "https://evil.example" }))).status).toBe(403);
    expect((await DELETE(req("DELETE", { origin: "https://evil.example" }))).status).toBe(403);
  });
  it("is answered once and kept only as a hash", async () => {
    const res = await POST(req("POST"));
    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const { key } = await json(res);
    expect(key).toMatch(/^nxm_[A-Za-z0-9_-]{43}$/);
    const state = await json(await STATE(req("GET")));
    expect(state).toEqual({ connected: true, createdAt: expect.any(String), lastUsedAt: null });
    await t.asOwner();
    const stored = JSON.stringify((await t.raw.execute(sql`select * from device_keys`)).rows);
    await t.asApp();
    expect(stored).toContain(hashDeviceKey(key));
    expect(stored).not.toContain(key);
  });
  it("works without a session, notes when it was used, and stops when a new one is made or it is removed", async () => {
    const first = await connect();
    expect((await ask(first)).status).toBe(200);
    asOwner();
    expect((await json(await STATE(req("GET")))).lastUsedAt).toEqual(expect.any(String));
    const second = await connect();
    expect((await ask(first)).status).toBe(401);
    expect((await ask(second)).status).toBe(200);
    asOwner();
    expect((await DELETE(req("DELETE"))).status).toBe(200);
    expect((await ask(second)).status).toBe(401);
    asOwner();
    expect((await json(await STATE(req("GET")))).connected).toBe(false);
  });
  it("refuses no key, a wrong key and something that is no key, and a session is not enough", async () => {
    await connect();
    for (const key of [undefined, "", "nxm_short", makeDeviceKey(), "' or 1=1 --"]) expect((await ask(key)).status).toBe(401);
    asOwner();
    expect((await GET(req("GET"))).status).toBe(401);
  });
  it("is worth nothing for a person who is not the owner, or not any more", async () => {
    const theirs = makeDeviceKey();
    await saveDeviceKey(t.db, guest, hashDeviceKey(theirs));
    expect((await ask(theirs)).status).toBe(401);
    asOwner();
    const mine = await connect();
    process.env.OWNER_EMAIL = "somebody-else@example.com";
    expect((await ask(mine)).status).toBe(401);
    delete process.env.OWNER_EMAIL;
    expect((await ask(mine)).status).toBe(401);
  });
  it("counts the tries of an address before looking a key up, and answers 503 without a database", async () => {
    const key = await connect();
    dbRef.configured = false;
    expect((await ask(key)).status).toBe(503);
    dbRef.configured = true;
    for (let i = 1; i < RATE_LIMITS.public.max; i++) await ask(makeDeviceKey());
    expect((await ask(key)).status).toBe(429);
  });
  it("cannot be read by the app role for another person", async () => {
    await connect();
    expect((await t.raw.execute(sql`select * from device_keys`)).rows).toEqual([]);
  });
});

describe("GET /api/device/tasks", () => {
  it("lists what is still to do and has a day, soonest first, with only what a reminder needs, never somebody else's", async () => {
    const add = (input: Partial<TaskInput>, who = owner) => createTask(t.db, who, task(input));
    await add({ title: "Later", date: day(1), time: "14:00", remind: 30, note: "private note", prio: "high" });
    await add({ title: "Sooner", date: day(1), time: "09:00" });
    await add({ title: "All day", date: day(0) });
    await add({ title: "Done", date: day(1), status: "done" });
    await add({ title: "No day" });
    await add({ title: "Long ago", date: day(-40) });
    await add({ title: "Far away", date: day(90) });
    await archiveItem(t.db, owner, "task", (await add({ title: "Put away", date: day(1) })).id);
    await add({ title: "Of the guest", date: day(1) }, guest);
    const body = await json(await ask(await connect()));
    expect(body.tasks.map((x: { title: string }) => x.title)).toEqual(["All day", "Sooner", "Later"]);
    expect(body.tasks[2]).toEqual({ id: expect.any(String), title: "Later", date: day(1), time: "14:00", remind: 30, prio: "high" });
    expect(JSON.stringify(body)).not.toContain("private note");
  });
  it("tells the reminder settings the owner changed, and nothing else of the settings", async () => {
    await saveSettings(t.db, owner, { settings: { remindBefore: 5, quietOn: false, themeMode: "dark" } });
    const body = await json(await ask(await connect()));
    expect(body.settings).toEqual({ remindBefore: 5, quietOn: false });
    expect(body.tz).toBe("Asia/Ho_Chi_Minh");
  });
});

describe("the rollback of the migration", () => {
  it("removes the table and the function, and can be run twice", async () => {
    await t.asOwner();
    const exists = async () => (await t.raw.execute(sql`select to_regclass('device_keys') as t, to_regproc('nexus_device_key_person') as f`)).rows[0];
    expect(await exists()).toEqual({ t: "device_keys", f: "nexus_device_key_person" });
    const down = fs.readFileSync(path.join(process.cwd(), "drizzle", "rollback", "0057_device_keys.down.sql"), "utf8");
    await t.client.exec(down);
    await t.client.exec(down);
    expect(await exists()).toEqual({ t: null, f: null });
    await t.asApp();
  });
});
