import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown, on: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.on }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { NextRequest } from "next/server";
import { GET as accessRoute } from "@/app/api/spotify/access/route";
import { GET as loginRoute } from "@/app/api/spotify/login/route";
import { GET as tokenRoute } from "@/app/api/spotify/token/route";
import { allowEmail } from "@/db/repos/allowed-emails";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let OWNER: string;
let MEMBER: string;
let FRIEND: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  OWNER = await upsertUser(t.db, { email: "boss@example.com", name: "Boss" });
  MEMBER = await upsertUser(t.db, { email: "member@example.com", name: "Member" });
  FRIEND = await upsertUser(t.db, { email: "friend@example.com", name: "Friend" });
  Object.assign(EMAIL, { [OWNER]: "boss@example.com", [MEMBER]: "member@example.com", [FRIEND]: "friend@example.com" });
  await allowEmail(t.db, { email: "friend@example.com", spotify: true });
  await allowEmail(t.db, { email: "member@example.com", gmailBeta: true }); // on the list, but not for Spotify
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  process.env.OWNER_EMAIL = "boss@example.com";
  process.env.SPOTIFY_CLIENT_ID = "client-id";
  process.env.SPOTIFY_COOKIE_SECRET = "x".repeat(40);
  process.env.SPOTIFY_REDIRECT_URI = "https://nexus.test/api/spotify/callback";
  dbRef.on = true;
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] } } : null);
const get = (path: string) => new NextRequest(`https://nexus.test${path}`, { headers: { host: "nexus.test" } });

describe("who may use Spotify (the owner chooses on the admin page)", () => {
  it("nobody without a session", async () => {
    as(null);
    expect((await accessRoute(get("/api/spotify/access"))).status).toBe(401);
    expect((await tokenRoute(get("/api/spotify/token"))).status).toBe(401);
  });

  it("a person who is not allowed is told so, gets no token and is not sent to Spotify to log in", async () => {
    as(MEMBER);
    const access = await accessRoute(get("/api/spotify/access"));
    expect(await access.json()).toEqual({ allowed: false });
    const token = await tokenRoute(get("/api/spotify/token"));
    expect(token.status).toBe(403);
    expect(await token.json()).toEqual({ error: "forbidden" });
    const login = await loginRoute(get("/api/spotify/login"));
    expect(login.status).toBe(307);
    expect(login.headers.get("location")).toBe("https://nexus.test/relax?spotify=forbidden");
  });

  it("a person the owner allowed may connect: access, an empty answer for the token (not connected yet), and the login goes to Spotify", async () => {
    as(FRIEND);
    expect(await (await accessRoute(get("/api/spotify/access"))).json()).toEqual({ allowed: true });
    expect((await tokenRoute(get("/api/spotify/token"))).status).toBe(204);
    const login = await loginRoute(get("/api/spotify/login"));
    expect(login.headers.get("location")).toContain("https://accounts.spotify.com/authorize");
  });

  it("the owner of the project always may, even without a row on the list", async () => {
    as(OWNER);
    expect(await (await accessRoute(get("/api/spotify/access"))).json()).toEqual({ allowed: true });
    expect((await tokenRoute(get("/api/spotify/token"))).status).toBe(204);
  });

  it("without a database (local development) there are no accounts to tell apart, so it is open", async () => {
    dbRef.on = false;
    as(MEMBER);
    expect((await tokenRoute(get("/api/spotify/token"))).status).toBe(204);
  });

  it("Spotify that is not set up on the server stays 404, whoever asks", async () => {
    delete process.env.SPOTIFY_CLIENT_ID;
    as(FRIEND);
    expect((await tokenRoute(get("/api/spotify/token"))).status).toBe(404);
  });
});
