import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => true }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE as removeRoute, POST as addRoute } from "@/app/api/admin/guests/route";
import { GET as overviewRoute } from "@/app/api/admin/overview/route";
import { GET as meRoute } from "@/app/api/me/route";
import { adminPeople, adminStats } from "@/db/repos/admin";
import { listAllowedEmails } from "@/db/repos/allowed-emails";
import { touchLastSeen, upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let OWNER: string;
let MEMBER: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  OWNER = await upsertUser(t.db, { email: "boss@example.com", name: "Boss" });
  MEMBER = await upsertUser(t.db, { email: "member@example.com", name: "Member" });
  EMAIL[OWNER] = "boss@example.com";
  EMAIL[MEMBER] = "member@example.com";
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  process.env.OWNER_EMAIL = "boss@example.com";
  process.env.SIGNUP_MODE = "invite";
  as(OWNER);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] } } : null);
const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://nexus.test${path}`, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const asOwnerDb = async <T>(fn: () => Promise<T>) => {
  await t.asOwner();
  try {
    return await fn();
  } finally {
    await t.asApp();
  }
};
const seenAt = (id: string) => asOwnerDb(async () => (await t.raw.execute(sql`select last_seen_at from users where id = ${id}`)).rows[0] as { last_seen_at: string | null });

describe("who may use the admin routes", () => {
  it("nobody without a session (401), and nobody but the owner of the project (403)", async () => {
    as(null);
    expect((await overviewRoute(req("GET", "/api/admin/overview"))).status).toBe(401);
    as(MEMBER);
    expect((await overviewRoute(req("GET", "/api/admin/overview"))).status).toBe(403);
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "x@example.com" }))).status).toBe(403);
    expect((await removeRoute(req("DELETE", "/api/admin/guests", { email: "x@example.com" }))).status).toBe(403);
    expect(await listAllowedEmails(t.db)).toEqual([]);
  });
  it("a change from another site is refused", async () => {
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "x@example.com" }, { origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("the guest list", () => {
  it("adds an address, updates its Gmail access and note, and takes it off", async () => {
    expect((await addRoute(req("POST", "/api/admin/guests", { email: " Friend@Example.com ", note: "bạn cùng lớp" }))).status).toBe(200);
    expect(await listAllowedEmails(t.db)).toMatchObject([{ email: "friend@example.com", role: "member", gmailBeta: false, note: "bạn cùng lớp" }]);
    // sending it again changes only what is sent
    await addRoute(req("POST", "/api/admin/guests", { email: "friend@example.com", gmailBeta: true }));
    expect(await listAllowedEmails(t.db)).toMatchObject([{ email: "friend@example.com", gmailBeta: true, note: "bạn cùng lớp" }]);
    expect((await removeRoute(req("DELETE", "/api/admin/guests", { email: "FRIEND@example.com" }))).status).toBe(200);
    expect(await listAllowedEmails(t.db)).toEqual([]);
    expect((await removeRoute(req("DELETE", "/api/admin/guests", { email: "friend@example.com" }))).status).toBe(404);
  });
  it("switches Spotify on and off for an address without touching its Gmail access or note", async () => {
    await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", gmailBeta: true, note: "bạn" }));
    await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", spotify: true }));
    expect(await listAllowedEmails(t.db)).toMatchObject([{ email: "music@example.com", gmailBeta: true, spotify: true, note: "bạn" }]);
    expect((await adminPeople(t.db)).find((p) => p.email === "music@example.com")).toMatchObject({ gmailBeta: true, spotify: true });
    await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", spotify: false }));
    expect(await listAllowedEmails(t.db)).toMatchObject([{ gmailBeta: true, spotify: false }]);
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", spotify: "yes" }))).status).toBe(422);
    await removeRoute(req("DELETE", "/api/admin/guests", { email: "music@example.com" }));
  });
  it("refuses what is not an address, and never takes the owner off", async () => {
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "no-at-sign" }))).status).toBe(422);
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "ok@example.com", note: "x".repeat(300) }))).status).toBe(422);
    expect((await removeRoute(req("DELETE", "/api/admin/guests", { email: "boss@example.com" }))).status).toBe(422);
  });
  it("cannot make anybody an owner through the route", async () => {
    await addRoute(req("POST", "/api/admin/guests", { email: "sneaky@example.com", role: "owner" }));
    expect((await listAllowedEmails(t.db)).find((g) => g.email === "sneaky@example.com")?.role).toBe("member");
    await removeRoute(req("DELETE", "/api/admin/guests", { email: "sneaky@example.com" }));
  });
});

describe("last seen and the numbers", () => {
  it("is empty until a person opens the app, then records it, at most once an hour", async () => {
    expect((await seenAt(MEMBER)).last_seen_at).toBeNull();
    await touchLastSeen(t.db, MEMBER);
    const first = (await seenAt(MEMBER)).last_seen_at;
    expect(first).not.toBeNull();
    await touchLastSeen(t.db, MEMBER);
    expect((await seenAt(MEMBER)).last_seen_at).toEqual(first); // within the hour: untouched
    await asOwnerDb(() => t.raw.execute(sql`update users set last_seen_at = now() - interval '2 hours' where id = ${MEMBER}`));
    await touchLastSeen(t.db, MEMBER);
    expect(new Date((await seenAt(MEMBER)).last_seen_at as string).getTime()).toBeGreaterThan(Date.now() - 60_000);
  });

  it("opening a page (GET /api/me) notes it for the person asking and nobody else", async () => {
    await asOwnerDb(() => t.raw.execute(sql`update users set last_seen_at = null`));
    as(OWNER);
    expect(await json(await meRoute(req("GET", "/api/me")))).toEqual({ userId: OWNER, owner: true });
    expect((await seenAt(OWNER)).last_seen_at).not.toBeNull();
    expect((await seenAt(MEMBER)).last_seen_at).toBeNull();
  });

  it("counts people who joined and who were here lately", async () => {
    await asOwnerDb(() =>
      t.raw.execute(sql`update users set created_at = case when id = ${MEMBER} then now() - interval '20 days' else now() end, last_seen_at = case when id = ${MEMBER} then now() - interval '3 days' else now() end`),
    );
    expect(await adminStats(t.db)).toEqual({ total: 2, joined7d: 1, joined30d: 2, active1d: 1, active7d: 2, active30d: 2 });
  });

  it("lists the guests and the people who have an account, one row per address", async () => {
    await addRoute(req("POST", "/api/admin/guests", { email: "invited@example.com", note: "chưa vào" }));
    await addRoute(req("POST", "/api/admin/guests", { email: "member@example.com", gmailBeta: true }));
    const people = await adminPeople(t.db);
    const by = (e: string) => people.find((p) => p.email === e)!;
    expect(people.map((p) => p.email).sort()).toEqual(["boss@example.com", "invited@example.com", "member@example.com"]);
    expect(by("invited@example.com")).toMatchObject({ listed: true, joinedAt: null, lastSeenAt: null, note: "chưa vào" });
    expect(by("member@example.com")).toMatchObject({ listed: true, gmailBeta: true });
    expect(by("member@example.com").joinedAt).not.toBeNull();
    expect(by("boss@example.com")).toMatchObject({ listed: false, role: null }); // has an account, is not on the list (the owner comes in through OWNER_EMAIL)
    const res = await overviewRoute(req("GET", "/api/admin/overview"));
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ signupMode: "invite", ownerEmail: "boss@example.com", stats: { total: 2 } });
  });

  it("the app role cannot read the functions' tables directly", async () => {
    await expect(t.db.execute(sql`select email from allowed_emails`)).rejects.toThrow();
  });
});
