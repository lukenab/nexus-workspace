import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
const dbRef = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => true }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { DELETE as removeRoute, GET as listRoute, PATCH as sortRoute } from "@/app/api/admin/feedback/route";
import { POST as sendRoute } from "@/app/api/feedback/route";
import { deleteAccount, exportAccount } from "@/db/repos/account";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { withUser } from "@/db/with-user";
import { MemoryLimiter } from "@/lib/api/rate-limit";

let t: TestDb;
let OWNER: string;
let MEMBER: string;
let OTHER: string;
const EMAIL: Record<string, string> = {};

beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  OWNER = await upsertUser(t.db, { email: "boss@example.com", name: "Boss" });
  MEMBER = await upsertUser(t.db, { email: "member@example.com", name: "Member" });
  OTHER = await upsertUser(t.db, { email: "other@example.com" });
  Object.assign(EMAIL, { [OWNER]: "boss@example.com", [MEMBER]: "member@example.com", [OTHER]: "other@example.com" });
}, 60_000);
afterAll(() => t.close());
beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  process.env.OWNER_EMAIL = "boss@example.com";
  as(MEMBER);
});

const as = (id: string | null) => (session.value = id ? { user: { id, email: EMAIL[id] } } : null);
const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://nexus.test${path}`, { method, headers: { host: "nexus.test", "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("sending feedback", () => {
  it("needs a session and a message, and refuses a change from another site", async () => {
    as(null);
    expect((await sendRoute(req("POST", "/api/feedback", { message: "hi" }))).status).toBe(401);
    as(MEMBER);
    expect((await sendRoute(req("POST", "/api/feedback", { message: "   " }))).status).toBe(422);
    expect((await sendRoute(req("POST", "/api/feedback", { message: "x".repeat(2001) }))).status).toBe(422);
    expect((await sendRoute(req("POST", "/api/feedback", { message: "hi" }, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("keeps the trimmed text with the page it came from, and is limited to a few an hour", async () => {
    expect((await sendRoute(req("POST", "/api/feedback", { message: "  Nút Lưu trữ khó thấy  ", page: "/note" }))).status).toBe(200);
    as(OTHER);
    await sendRoute(req("POST", "/api/feedback", { message: "Cảm ơn nhé" }));
    as(MEMBER);
    for (let i = 0; i < 9; i++) expect((await sendRoute(req("POST", "/api/feedback", { message: `m${i}` }))).status).toBe(200);
    expect((await sendRoute(req("POST", "/api/feedback", { message: "one too many" }))).status).toBe(429);
  });
});

describe("who reads it", () => {
  it("a member cannot list or remove messages (403), nobody without a session (401)", async () => {
    expect((await listRoute(req("GET", "/api/admin/feedback"))).status).toBe(403);
    expect((await removeRoute(req("DELETE", "/api/admin/feedback", { id: crypto.randomUUID() }))).status).toBe(403);
    as(null);
    expect((await listRoute(req("GET", "/api/admin/feedback"))).status).toBe(401);
  });

  it("the app role sees only its own rows, even without the admin function", async () => {
    const mine = await withUser(t.db, MEMBER, (tx) => tx.execute(sql`select message from feedback`));
    const theirs = await withUser(t.db, OTHER, (tx) => tx.execute(sql`select message from feedback`));
    expect(mine.rows.length).toBe(10);
    expect((theirs.rows as { message: string }[]).map((r) => r.message)).toEqual(["Cảm ơn nhé"]);
    await expect(withUser(t.db, MEMBER, (tx) => tx.execute(sql`delete from feedback`))).rejects.toThrow();
  });

  it("the owner lists everything newest first with who wrote it, and removes one", async () => {
    as(OWNER);
    const res = await listRoute(req("GET", "/api/admin/feedback"));
    expect(res.status).toBe(200);
    const { items } = await json(res);
    expect(items.length).toBe(11);
    expect(items.find((i: { message: string }) => i.message === "Nút Lưu trữ khó thấy")).toMatchObject({ email: "member@example.com", name: "Member", page: "/note" });
    expect(items.find((i: { message: string }) => i.message === "Cảm ơn nhé")).toMatchObject({ email: "other@example.com", page: "" });
    const id = items[0].id;
    expect((await removeRoute(req("DELETE", "/api/admin/feedback", { id }))).status).toBe(200);
    expect((await removeRoute(req("DELETE", "/api/admin/feedback", { id }))).status).toBe(404);
    expect((await removeRoute(req("DELETE", "/api/admin/feedback", { id: "not-a-uuid" }))).status).toBe(422);
    expect((await json(await listRoute(req("GET", "/api/admin/feedback")))).items.length).toBe(10);
  });

  it("the owner sorts a message and says where they are with it; the rest stays as it was", async () => {
    as(OWNER);
    const read = async () => ((await json(await listRoute(req("GET", "/api/admin/feedback")))).items as { id: string; message: string; category: string; status: string }[]).find((i) => i.message === "Nút Lưu trữ khó thấy")!;
    const target = await read();
    expect(target).toMatchObject({ category: "", status: "new" }); // what a person sends starts unsorted and new
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id: target.id, category: "ui" }))).status).toBe(200);
    expect(await read()).toMatchObject({ category: "ui", status: "new" });
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id: target.id, status: "doing" }))).status).toBe(200);
    expect(await read()).toMatchObject({ category: "ui", status: "doing" });
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id: target.id, category: "", status: "done" }))).status).toBe(200);
    expect(await read()).toMatchObject({ category: "", status: "done" });
  });

  it("refuses a value that is not one of the allowed ones, nothing to change, a message that is not there and a change from a member", async () => {
    as(OWNER);
    const id = ((await json(await listRoute(req("GET", "/api/admin/feedback")))).items as { id: string }[])[0].id;
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id, category: "spam" }))).status).toBe(422);
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id, status: "finished" }))).status).toBe(422);
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id }))).status).toBe(422);
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id: "not-a-uuid", status: "done" }))).status).toBe(422);
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id: crypto.randomUUID(), status: "done" }))).status).toBe(404);
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id, status: "done" }, { origin: "https://evil.example" }))).status).toBe(403);
    as(MEMBER);
    expect((await sortRoute(req("PATCH", "/api/admin/feedback", { id, status: "done" }))).status).toBe(403);
    // and the person who wrote it cannot sort it themselves, even straight in the database
    await expect(withUser(t.db, MEMBER, (tx) => tx.execute(sql`update feedback set status = 'done'`))).rejects.toThrow();
  });

  it("a person's export carries their own messages and deleting the account takes them away", async () => {
    const doc = await exportAccount(t.db, OTHER);
    expect(doc.feedback.map((f) => f.message)).toEqual(["Cảm ơn nhé"]);
    expect((await deleteAccount(t.db, OTHER)).removed).toBe(true);
    await t.asOwner();
    const left = (await t.raw.execute(sql`select count(*)::int as n from feedback where user_id = ${OTHER}`)).rows[0] as { n: number };
    await t.asApp();
    expect(left.n).toBe(0);
  });
});
