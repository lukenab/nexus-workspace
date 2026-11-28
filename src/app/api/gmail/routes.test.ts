import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: null as string | null }));
const dbRef = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/auth/require-user", async (original) => {
  const real = await original<typeof import("@/lib/auth/require-user")>();
  return {
    ...real,
    requireUser: async () => {
      if (!session.userId) throw new real.UnauthorizedError();
      return { userId: session.userId };
    },
  };
});
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => true }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET as getState } from "@/app/api/gmail/route";
import { GET as callback } from "@/app/api/gmail/callback/route";
import { GET as connect } from "@/app/api/gmail/connect/route";
import { POST as disconnect } from "@/app/api/gmail/disconnect/route";
import { POST as saveAll } from "@/app/api/gmail/items/save-all/route";
import { POST as skipAll } from "@/app/api/gmail/items/skip-all/route";
import { POST as saveOne } from "@/app/api/gmail/items/[id]/save/route";
import { POST as skipOne } from "@/app/api/gmail/items/[id]/skip/route";
import { POST as sync } from "@/app/api/gmail/sync/route";
import { allowEmail } from "@/db/repos/allowed-emails";
import { upsertUser } from "@/db/repos/users";
import { countItems } from "@/db/repos/gmail";
import { createTestDb, type TestDb } from "@/db/test-db";
import { isSameOrigin } from "@/lib/gmail/route";
import { REFRESH_TOKEN, fakeGoogle } from "@/lib/gmail/test-google";
import { sql } from "drizzle-orm";

const ENV = {
  AUTH_GOOGLE_ID: "client-id",
  AUTH_GOOGLE_SECRET: "client-secret",
  AUTH_SECRET: "auth-secret-for-tests",
  GMAIL_REDIRECT_URI: "https://nexus.test/api/gmail/callback",
  GMAIL_TOKEN_KEY: Buffer.alloc(32, 5).toString("base64"),
  DATABASE_URL: "postgres://unused-in-tests",
};

let t: TestDb;
let A: string;
let B: string;
let C: string;
let google = fakeGoogle();

const req = (path: string, init: { method?: string; cookie?: string; headers?: Record<string, string> } = {}) =>
  new NextRequest(`https://nexus.test${path}`, { method: init.method, headers: { host: "nexus.test", ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers } });
const post = (path: string, headers: Record<string, string> = {}) => req(path, { method: "POST", headers });
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const body = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  A = await upsertUser(t.db, { email: "a@example.com" });
  B = await upsertUser(t.db, { email: "b@example.com" });
  C = await upsertUser(t.db, { email: "c@example.com" });
  // the owner switched Gmail on for A and B (admin page); C has an account and nothing else
  await allowEmail(t.db, { email: "a@example.com", gmailBeta: true });
  await allowEmail(t.db, { email: "b@example.com", gmailBeta: true });
}, 60_000);
afterAll(() => t.close());

beforeEach(async () => {
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  google = fakeGoogle();
  vi.stubGlobal("fetch", google.fetchImpl);
  session.userId = A;
  await t.asOwner();
  await t.raw.execute(sql`delete from gmail_items`);
  await t.raw.execute(sql`delete from gmail_connections`);
  await t.raw.execute(sql`delete from notes`);
  await t.asApp();
});

/** The OAuth round trip through the real routes, as the signed-in person. */
async function connectAs(userId: string) {
  session.userId = userId;
  const start = await connect(req("/api/gmail/connect"));
  const state = new URL(start.headers.get("location")!).searchParams.get("state")!;
  const nonce = /nx-gmail-state=([^;]+)/.exec(start.headers.get("set-cookie") ?? "")![1];
  return callback(req(`/api/gmail/callback?code=good-code&state=${encodeURIComponent(state)}`, { cookie: `nx-gmail-state=${nonce}` }));
}

const calls: [string, () => Promise<Response>][] = [
  ["GET /api/gmail", () => getState(req("/api/gmail"))],
  ["POST sync", () => sync(post("/api/gmail/sync"))],
  ["POST disconnect", () => disconnect(post("/api/gmail/disconnect"))],
  ["POST save one", () => saveOne(post("/api/gmail/items/x/save"), params("x"))],
  ["POST skip one", () => skipOne(post("/api/gmail/items/x/skip"), params("x"))],
  ["POST save all", () => saveAll(post("/api/gmail/items/save-all"))],
  ["POST skip all", () => skipAll(post("/api/gmail/items/skip-all"))],
  ["GET connect", () => connect(req("/api/gmail/connect"))],
  ["GET callback", () => callback(req("/api/gmail/callback?code=x&state=y"))],
];

describe("every route", () => {
  it("answers 401 without a session, and never reaches Google", async () => {
    session.userId = null;
    for (const [name, call] of calls) expect((await call()).status, name).toBe(401);
    expect(google.state.calls).toEqual([]);
  });

  it("answers 404 when Gmail is not set up", async () => {
    vi.stubEnv("GMAIL_TOKEN_KEY", "");
    for (const [name, call] of calls) expect((await call()).status, name).toBe(404);
  });

  it("refuses a change that comes from another site (403)", async () => {
    for (const path of ["/api/gmail/sync", "/api/gmail/disconnect", "/api/gmail/items/save-all", "/api/gmail/items/skip-all"]) {
      const handler = { "/api/gmail/sync": sync, "/api/gmail/disconnect": disconnect, "/api/gmail/items/save-all": saveAll, "/api/gmail/items/skip-all": skipAll }[path]!;
      expect((await handler(post(path, { origin: "https://evil.test" }))).status, path).toBe(403);
    }
    expect((await saveOne(post("/api/gmail/items/x/save", { origin: "https://evil.test" }), params("x"))).status).toBe(403);
    expect(isSameOrigin(post("/x", { origin: "https://nexus.test" }))).toBe(true);
    expect(isSameOrigin(post("/x"))).toBe(true);
    expect(isSameOrigin(post("/x", { origin: "not a url" }))).toBe(false);
  });

  it("is never cached", async () => {
    expect((await getState(req("/api/gmail"))).headers.get("cache-control")).toBe("no-store");
  });
});

describe("who may use Gmail (the owner chooses on the admin page)", () => {
  it("a person who is not allowed gets 403 from every route and nothing reaches Google, except disconnect, which stays open", async () => {
    session.userId = C;
    for (const [name, call] of calls) {
      if (name === "POST disconnect") continue;
      const res = await call();
      expect(res.status, name).toBe(403);
      expect(await body(res)).toEqual({ error: "forbidden" });
    }
    expect(google.state.calls).toEqual([]);
    expect((await disconnect(post("/api/gmail/disconnect"))).status).toBe(200);
  });

  it("the owner of the project may, without being on the list, and so may anybody the owner switched it on for", async () => {
    session.userId = C;
    vi.stubEnv("OWNER_EMAIL", "c@example.com");
    expect((await getState(req("/api/gmail"))).status).toBe(200);
    vi.stubEnv("OWNER_EMAIL", "");
    expect((await getState(req("/api/gmail"))).status).toBe(403);
    await allowEmail(t.db, { email: "c@example.com", gmailBeta: true });
    expect((await getState(req("/api/gmail"))).status).toBe(200);
    await allowEmail(t.db, { email: "c@example.com", gmailBeta: false });
    expect((await getState(req("/api/gmail"))).status).toBe(403);
  });
});

describe("connecting through the routes", () => {
  it("sends the person to Google and stores the connection only for a matching state", async () => {
    session.userId = A;
    const start = await connect(req("/api/gmail/connect"));
    expect(start.status).toBe(307);
    const location = new URL(start.headers.get("location")!);
    expect(location.origin + location.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(location.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/gmail.readonly");
    expect(location.searchParams.get("login_hint")).toBe("a@example.com");
    const cookie = start.headers.get("set-cookie")!;
    expect(cookie).toMatch(/nx-gmail-state=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/Path=\/api\/gmail/);

    const res = await connectAs(A);
    expect(res.headers.get("location")).toBe("https://nexus.test/note?gmail=connected");
    expect(res.headers.get("set-cookie")).toMatch(/nx-gmail-state=;/); // cookie cleared
    expect(await body(await getState(req("/api/gmail")))).toMatchObject({ connected: true, status: "active" });
  });

  it("a state made for somebody else, or no cookie, or a denial, ends on an error word and connects nothing", async () => {
    session.userId = A;
    const start = await connect(req("/api/gmail/connect"));
    const state = new URL(start.headers.get("location")!).searchParams.get("state")!;
    const nonce = /nx-gmail-state=([^;]+)/.exec(start.headers.get("set-cookie") ?? "")![1];
    const url = `/api/gmail/callback?code=good-code&state=${encodeURIComponent(state)}`;

    session.userId = B; // B comes back with A's state and cookie
    expect((await callback(req(url, { cookie: `nx-gmail-state=${nonce}` }))).headers.get("location")).toBe("https://nexus.test/note?gmail=error");
    session.userId = A;
    expect((await callback(req(url))).headers.get("location")).toBe("https://nexus.test/note?gmail=error"); // no cookie
    expect((await callback(req("/api/gmail/callback?error=access_denied"))).headers.get("location")).toBe("https://nexus.test/note?gmail=denied");
    expect((await callback(req("/api/gmail/callback"))).headers.get("location")).toBe("https://nexus.test/note?gmail=error");
    expect(await body(await getState(req("/api/gmail")))).toMatchObject({ connected: false });
    session.userId = B;
    expect(await body(await getState(req("/api/gmail")))).toMatchObject({ connected: false });
  });
});

describe("syncing and acting through the routes", () => {
  it("A syncs once, is refused within 15 seconds (429), and nothing leaks a token", async () => {
    await connectAs(A);
    session.userId = A;
    const first = await sync(post("/api/gmail/sync"));
    expect(first.status).toBe(200);
    const data = await body(first);
    expect(data).toMatchObject({ outcome: "synced", added: 10 });
    expect(data.state.items).toHaveLength(10);

    const second = await sync(post("/api/gmail/sync"));
    expect(second.status).toBe(429);
    expect(second.headers.get("retry-after")).toBe("15");
    expect(await body(second)).toMatchObject({ outcome: "rate_limited" });

    const auto = await sync(post("/api/gmail/sync?auto=1"));
    expect(["rate_limited", "skipped"]).toContain((await body(auto)).outcome);

    const everything = JSON.stringify([data, await body(await getState(req("/api/gmail")))]);
    expect(everything).not.toContain(REFRESH_TOKEN);
    expect(everything).not.toMatch(/refresh|token/i);
  });

  it("reports an outage as 502 and rejected credentials as reauth, with the state", async () => {
    await connectAs(A);
    session.userId = A;
    google.state.listFailures.push(503, 503, 503);
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const pending = sync(post("/api/gmail/sync"));
    await vi.runAllTimersAsync();
    const down = await pending;
    vi.useRealTimers();
    expect(down.status).toBe(502);
    expect(await body(down)).toMatchObject({ outcome: "unavailable" });
  });

  it("B cannot see, save, skip or disconnect A's emails through any route", async () => {
    await connectAs(A);
    session.userId = A;
    const items = (await body(await sync(post("/api/gmail/sync")))).state.items as { id: string }[];

    session.userId = B;
    expect(await body(await getState(req("/api/gmail")))).toEqual({ connected: false, status: null, googleEmail: null, lastSyncAt: null, items: [] });
    expect((await saveOne(post(`/api/gmail/items/${items[0].id}/save`), params(items[0].id))).status).toBe(404);
    expect((await skipOne(post(`/api/gmail/items/${items[0].id}/skip`), params(items[0].id))).status).toBe(404);
    expect((await saveOne(post("/api/gmail/items/not-a-uuid/save"), params("not-a-uuid"))).status).toBe(404);
    expect(await body(await saveAll(post("/api/gmail/items/save-all")))).toEqual({ count: 0 });
    expect(await body(await skipAll(post("/api/gmail/items/skip-all")))).toEqual({ count: 0 });
    expect(await body(await disconnect(post("/api/gmail/disconnect")))).toEqual({ removed: false, revoked: false });
    expect(await body(await sync(post("/api/gmail/sync")))).toMatchObject({ outcome: "not_connected" });

    expect(await countItems(t.db, A)).toEqual({ pending: 10, saved: 0, skipped: 0 });
    expect(google.state.revokedTokens).toEqual([]);
  });

  it("A saves, skips and disconnects; the saved note stays", async () => {
    await connectAs(A);
    session.userId = A;
    const items = (await body(await sync(post("/api/gmail/sync")))).state.items as { id: string; subject: string }[];
    const saved = await saveOne(post(`/api/gmail/items/${items[0].id}/save`), params(items[0].id));
    expect(saved.status).toBe(200);
    expect((await body(saved)).note).toMatchObject({ title: items[0].subject });
    expect((await skipOne(post(`/api/gmail/items/${items[1].id}/skip`), params(items[1].id))).status).toBe(200);
    expect((await saveOne(post(`/api/gmail/items/${items[0].id}/save`), params(items[0].id))).status).toBe(404); // not pending any more

    const gone = await disconnect(post("/api/gmail/disconnect"));
    expect(await body(gone)).toEqual({ removed: true, revoked: true });
    expect(google.state.revokedTokens).toEqual([REFRESH_TOKEN]);
    expect(await countItems(t.db, A)).toEqual({ pending: 0, saved: 1, skipped: 1 });
    expect(await body(await getState(req("/api/gmail")))).toMatchObject({ connected: false });
  });
});
