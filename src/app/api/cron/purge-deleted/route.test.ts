import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const dbRef = vi.hoisted(() => ({ db: null as unknown, configured: true }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => dbRef.db, databaseConfigured: () => dbRef.configured }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET } from "@/app/api/cron/purge-deleted/route";
import * as archive from "@/db/repos/archive";
import * as plansRepo from "@/db/repos/plans";
import { upsertUser } from "@/db/repos/users";
import { createTestDb, type TestDb } from "@/db/test-db";
import { config } from "@/proxy";

let t: TestDb;
let U: string;
beforeAll(async () => {
  t = await createTestDb();
  dbRef.db = t.db;
  U = await upsertUser(t.db, { email: "cron@example.com", name: "Cron" });
}, 60_000);
afterAll(() => t.close());
afterEach(() => {
  delete process.env.CRON_SECRET;
  dbRef.configured = true;
});

const call = (authorization?: string) => GET(new Request("https://nexus.test/api/cron/purge-deleted", { headers: authorization ? { authorization } : {} }));
const task = (title: string): plansRepo.TaskInput => ({ title, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] });

async function oldDeletedTask(): Promise<string> {
  const { id } = await plansRepo.createTask(t.db, U, task("old"));
  await archive.archiveItem(t.db, U, "task", id);
  await archive.deleteItem(t.db, U, "task", id);
  await t.asOwner();
  await t.raw.execute(sql.raw(`update plan_tasks set deleted_at = now() - interval '25 hours' where id = '${id}'`));
  await t.asApp();
  return id;
}

describe("the daily wipe route", () => {
  it("does nothing, and says so, while CRON_SECRET is not set", async () => {
    const id = await oldDeletedTask();
    const res = await call("Bearer anything");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "not_configured" });
    await t.asOwner();
    expect(((await t.raw.execute(sql.raw(`select count(*)::int as n from plan_tasks where id = '${id}'`))).rows[0] as { n: number }).n).toBe(1);
    await t.asApp();
  });
  it("refuses a missing or wrong secret without touching the data", async () => {
    process.env.CRON_SECRET = "right-secret-value";
    const id = await oldDeletedTask();
    for (const header of [undefined, "", "Bearer wrong-secret-value", "right-secret-value", "Bearer right-secret-valu", "Bearer right-secret-value-and-more", "bearer right-secret-value"]) {
      const res = await call(header);
      expect(res.status, String(header)).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    await t.asOwner();
    expect(((await t.raw.execute(sql.raw(`select count(*)::int as n from plan_tasks where id = '${id}'`))).rows[0] as { n: number }).n).toBe(1);
    await t.asApp();
  });
  it("wipes what was deleted long ago when the secret is right, and reports how many", async () => {
    process.env.CRON_SECRET = "right-secret-value";
    const keep = (await plansRepo.createTask(t.db, U, task("keep"))).id;
    const res = await call("Bearer right-secret-value");
    expect(res.status).toBe(200);
    expect(((await res.json()) as { purged: number }).purged).toBeGreaterThanOrEqual(1);
    expect((await plansRepo.getTask(t.db, U, keep))?.title).toBe("keep");
    expect(await archive.purgeDeleted(t.db)).toBe(0);
  });
  it("answers 503 when there is no database", async () => {
    process.env.CRON_SECRET = "right-secret-value";
    dbRef.configured = false;
    expect((await call("Bearer right-secret-value")).status).toBe(503);
  });
  it("is reachable without a session: the proxy leaves /api/cron out", () => {
    const pattern = new RegExp(`^${config.matcher[0]}$`);
    expect(pattern.test("/api/cron/purge-deleted")).toBe(false);
    expect(pattern.test("/api/health")).toBe(false);
    expect(pattern.test("/api/device/tasks")).toBe(false);
    expect(pattern.test("/api/admin/device-key")).toBe(true);
    expect(pattern.test("/privacy")).toBe(false);
    expect(pattern.test("/terms")).toBe(false);
    expect(pattern.test("/privacy-settings")).toBe(true);
    expect(pattern.test("/api/gmail")).toBe(true);
    expect(pattern.test("/plan")).toBe(true);
  });
});
