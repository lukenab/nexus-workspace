import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => true }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { POST as addRoute } from "@/app/api/admin/guests/route";
import { GET as dashboardRoute } from "@/app/api/admin/dashboard/route";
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
beforeEach(async () => {
  await asOwnerDb(() => t.raw.execute(sql`delete from allowed_emails`));
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  process.env.OWNER_EMAIL = "boss@example.com";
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
    expect(await listAllowedEmails(t.db)).toEqual([]);
  });
  it("a change from another site is refused", async () => {
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "x@example.com" }, { origin: "https://evil.example" }))).status).toBe(403);
  });
});

describe("what the owner allows per person", () => {
  it("gives a person who has no row yet one, updates the Gmail trial, and a second change leaves the first alone", async () => {
    expect((await addRoute(req("POST", "/api/admin/guests", { email: " Friend@Example.com ", gmailBeta: true }))).status).toBe(200);
    expect(await listAllowedEmails(t.db)).toMatchObject([{ email: "friend@example.com", role: "member", gmailBeta: true, spotify: false }]);
    await addRoute(req("POST", "/api/admin/guests", { email: "friend@example.com", spotify: true }));
    expect(await listAllowedEmails(t.db)).toMatchObject([{ email: "friend@example.com", gmailBeta: true, spotify: true }]);
  });
  it("switches Spotify on and off for an address without touching its Gmail access", async () => {
    await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", gmailBeta: true }));
    await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", spotify: true }));
    expect(await listAllowedEmails(t.db)).toMatchObject([{ email: "music@example.com", gmailBeta: true, spotify: true }]);
    expect((await adminPeople(t.db)).find((p) => p.email === "music@example.com")).toMatchObject({ gmailBeta: true, spotify: true });
    await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", spotify: false }));
    expect(await listAllowedEmails(t.db)).toMatchObject([{ gmailBeta: true, spotify: false }]);
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "music@example.com", spotify: "yes" }))).status).toBe(422);
  });
  it("refuses what is not an address", async () => {
    expect((await addRoute(req("POST", "/api/admin/guests", { email: "no-at-sign" }))).status).toBe(422);
  });
  it("cannot make anybody an owner through the route", async () => {
    await addRoute(req("POST", "/api/admin/guests", { email: "sneaky@example.com", role: "owner" }));
    expect((await listAllowedEmails(t.db)).find((g) => g.email === "sneaky@example.com")?.role).toBe("member");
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
    expect(await json(await meRoute(req("GET", "/api/me")))).toEqual({ userId: OWNER, owner: true, access: { gmail: true, spotify: true } });
    expect((await seenAt(OWNER)).last_seen_at).not.toBeNull();
    expect((await seenAt(MEMBER)).last_seen_at).toBeNull();
  });

  it("GET /api/me says what the person may use: the owner everything, anybody else what the owner switched on", async () => {
    as(MEMBER);
    expect(await json(await meRoute(req("GET", "/api/me")))).toEqual({ userId: MEMBER, owner: false, access: { gmail: false, spotify: false } });
    as(OWNER);
    await addRoute(req("POST", "/api/admin/guests", { email: "member@example.com", gmailBeta: true }));
    as(MEMBER);
    expect((await json(await meRoute(req("GET", "/api/me")))).access).toEqual({ gmail: true, spotify: false });
  });

  it("counts people who joined and who were here lately", async () => {
    await asOwnerDb(() =>
      t.raw.execute(sql`update users set created_at = case when id = ${MEMBER} then now() - interval '20 days' else now() end, last_seen_at = case when id = ${MEMBER} then now() - interval '3 days' else now() end`),
    );
    expect(await adminStats(t.db)).toEqual({ total: 2, joined7d: 1, joined30d: 2, active1d: 1, active7d: 2, active30d: 2 });
  });

  it("lists the people who have an account and the rows of the list, one row per address", async () => {
    await addRoute(req("POST", "/api/admin/guests", { email: "invited@example.com", spotify: true }));
    await addRoute(req("POST", "/api/admin/guests", { email: "member@example.com", gmailBeta: true }));
    const people = await adminPeople(t.db);
    const by = (e: string) => people.find((p) => p.email === e)!;
    expect(people.map((p) => p.email).sort()).toEqual(["boss@example.com", "invited@example.com", "member@example.com"]);
    expect(by("invited@example.com")).toMatchObject({ listed: true, joinedAt: null, lastSeenAt: null, spotify: true, name: "" });
    // the name the account has, and none for an address that was only invited
    expect([by("member@example.com").name, by("boss@example.com").name]).toEqual(["Member", "Boss"]);
    expect(by("member@example.com")).toMatchObject({ listed: true, gmailBeta: true });
    expect(by("member@example.com").joinedAt).not.toBeNull();
    expect(by("boss@example.com")).toMatchObject({ listed: false, role: null }); // has an account, is not on the list (the owner comes in through OWNER_EMAIL)
    const res = await overviewRoute(req("GET", "/api/admin/overview"));
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ ownerEmail: "boss@example.com", stats: { total: 2 } });
  });

  it("the dashboard counts new accounts per day and the use of each feature, over every account, without reading anything they wrote", async () => {
    const today = sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`;
    await asOwnerDb(async () => {
      await t.raw.execute(sql`update users set created_at = now() - interval '3 days' where id = ${MEMBER}`);
      await t.raw.execute(sql`insert into plan_tasks (user_id) values (${MEMBER}), (${MEMBER})`);
      await t.raw.execute(sql`update plan_tasks set created_at = now() - interval '10 days' where user_id = ${MEMBER} and id = (select id from plan_tasks where user_id = ${MEMBER} limit 1)`);
      await t.raw.execute(sql`insert into notes (user_id) values (${MEMBER}), (${MEMBER}), (${OWNER})`);
      await t.raw.execute(sql`insert into habits (user_id, name, color, days) values (${OWNER}, 'x', '#ffffff', '{0}')`);
      await t.raw.execute(sql`insert into focus_tally (user_id, day, minutes) values (${MEMBER}, ${today}, 25), (${MEMBER}, ${today} - 8, 30)`);
      await t.raw.execute(sql`insert into review_tally (user_id, day, n, "right") values (${MEMBER}, ${today}, 10, 7)`);
    });
    const res = await dashboardRoute(req("GET", "/api/admin/dashboard"));
    expect(res.status).toBe(200);
    const { signups, usage } = await json(res);
    expect(signups).toHaveLength(30);
    expect(signups.reduce((sum: number, d: { n: number }) => sum + d.n, 0)).toBe(2);
    expect(signups[29].n).toBe(1); // the owner, today
    expect(signups[26].n).toBe(1); // the member, three days ago
    const by = (f: string) => usage.find((u: { feature: string }) => u.feature === f);
    expect(by("tasks")).toEqual({ feature: "tasks", total: 2, last7d: 1, people: 1 });
    expect(by("notes")).toEqual({ feature: "notes", total: 3, last7d: 3, people: 2 });
    expect(by("habits")).toEqual({ feature: "habits", total: 1, last7d: 1, people: 1 });
    expect(by("decks")).toEqual({ feature: "decks", total: 0, last7d: 0, people: 0 });
    expect(by("focus")).toEqual({ feature: "focus", total: 55, last7d: 25, people: 1 });
    expect(by("review")).toEqual({ feature: "review", total: 10, last7d: 10, people: 1 });
    await asOwnerDb(async () => {
      for (const table of ["plan_tasks", "notes", "habits", "focus_tally", "review_tally"]) await t.raw.execute(sql.raw(`delete from ${table}`));
    });
  });

  it("only the owner reads the dashboard", async () => {
    as(MEMBER);
    expect((await dashboardRoute(req("GET", "/api/admin/dashboard"))).status).toBe(403);
    as(null);
    expect((await dashboardRoute(req("GET", "/api/admin/dashboard"))).status).toBe(401);
  });

  it("the app role cannot read the functions' tables directly", async () => {
    await expect(t.db.execute(sql`select email from allowed_emails`)).rejects.toThrow();
  });
});
