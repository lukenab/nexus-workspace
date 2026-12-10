import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET as optionsGet, PUT as optionsPut } from "@/app/api/plan-options/route";
import { GET, PUT } from "@/app/api/settings/route";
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
  new Request("https://nexus.test/api/settings", { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const read = async (who: string) => {
  as(who);
  return (await json(await GET(req("GET")))).settings as Record<string, unknown>;
};
const save = async (who: string, body: unknown) => {
  as(who);
  return PUT(req("PUT", body));
};

describe("the settings that follow a person", () => {
  it("answers 401 without a session, 503 without a database and 403 for a change from another site", async () => {
    as(null);
    expect((await GET(req("GET"))).status).toBe(401);
    expect((await PUT(req("PUT", {}))).status).toBe(401);
    as(A);
    dbRef.configured = false;
    expect((await GET(req("GET"))).status).toBe(503);
    dbRef.configured = true;
    expect((await PUT(req("PUT", { scene: "saigon" }, { origin: "https://evil.example" }))).status).toBe(403);
  });
  it("starts with nothing set, saves what the person has as a whole, and replaces it on the next save", async () => {
    expect(await read(A)).toEqual({});
    const first = { themeMode: "dark", scene: "saigon", level: 4, calmAtWork: false, veil: 0.3, blur: 4, remindAt: "08:30", remindBefore: 30, chime: false, remindOn: true, quietOn: false, quietFrom: "23:00", quietTo: "06:30", digestOn: false, learnNew: 10, learnReview: 0 };
    const res = await save(A, first);
    expect(res.status).toBe(200);
    expect((await json(res)).settings).toEqual(first);
    expect(await read(A)).toEqual(first);
    await save(A, { themeMode: "light" });
    expect(await read(A)).toEqual({ themeMode: "light" });
  });
  it("keeps every person's own", async () => {
    await save(A, { scene: "saigon", themeMode: "dark" });
    expect(await read(B)).toEqual({});
    await save(B, { scene: "hoguom" });
    expect(await read(A)).toEqual({ scene: "saigon", themeMode: "dark" });
    expect(await read(B)).toEqual({ scene: "hoguom" });
  });
  it("refuses a value that does not fit, naming the field, and leaves what was saved", async () => {
    await save(A, { scene: "saigon" });
    const res = await save(A, { scene: "paris", level: 9 });
    expect(res.status).toBe(422);
    expect(Object.keys((await json(res)).error?.fields ?? {}).sort()).toEqual(["level", "scene"]);
    expect(await read(A)).toEqual({ scene: "saigon" });
  });
  it("does not save a setting of the device, or a key it does not know", async () => {
    const res = await save(A, { scene: "hoguom", mobileMotion: true, desktopNotify: true, somethingNew: 1 });
    expect(res.status).toBe(200);
    expect(await read(A)).toEqual({ scene: "hoguom" });
    expect((await getSettings(t.db, A)).settings).toEqual({ scene: "hoguom" });
  });
  it("gives back only what is valid when the database holds something else (one bad value never loses the others)", async () => {
    await saveSettings(t.db, A, { settings: { scene: "saigon", level: 99, themeMode: "dark", mobileMotion: true } });
    expect(await read(A)).toEqual({ scene: "saigon", themeMode: "dark" });
  });
  it("is kept apart from the other things in the same row: the quote, the time zone and the statuses and priorities are not touched", async () => {
    await saveSettings(t.db, A, { tz: "Asia/Tokyo", quote: "giữ nguyên" });
    as(A);
    const option = { id: crypto.randomUUID(), name: "Đang review", color: "purple", group: "doing" };
    await optionsPut(new Request("https://nexus.test/api/plan-options", { method: "PUT", headers: { host: "nexus.test", "content-type": "application/json" }, body: JSON.stringify({ status: [option], prio: [] }) }));
    await save(A, { themeMode: "auto" });
    expect(await getSettings(t.db, A)).toMatchObject({ tz: "Asia/Tokyo", quote: "giữ nguyên", settings: { themeMode: "auto" } });
    as(A);
    const options = (await json(await optionsGet(new Request("https://nexus.test/api/plan-options", { headers: { host: "nexus.test" } })))).options;
    expect(options.status).toEqual([option]);
  });
});
