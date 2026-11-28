import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InvalidError } from "@/db/errors";
import * as repo from "@/db/repos/allowed-emails";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
afterAll(() => t.close());

describe("the guest list", () => {
  it("starts empty and finds nobody", async () => {
    expect(await repo.listAllowedEmails(t.db)).toEqual([]);
    expect(await repo.lookupAllowedEmail(t.db, "nobody@example.com")).toBeNull();
  });
  it("adds an address (any case, extra spaces) and finds it the same way", async () => {
    await repo.allowEmail(t.db, { email: "  Friend@Example.COM ", note: "bạn cùng lớp" });
    expect(await repo.lookupAllowedEmail(t.db, "friend@example.com")).toEqual({ role: "member", gmailBeta: false, spotify: false });
    expect(await repo.lookupAllowedEmail(t.db, "FRIEND@example.com ")).toEqual({ role: "member", gmailBeta: false, spotify: false });
    const [row] = await repo.listAllowedEmails(t.db);
    expect(row).toMatchObject({ email: "friend@example.com", role: "member", gmailBeta: false, note: "bạn cùng lớp" });
    expect(new Date(row.invitedAt).getTime()).not.toBeNaN();
  });
  it("updates an address in place: Gmail access and role", async () => {
    await repo.allowEmail(t.db, { email: "friend@example.com", gmailBeta: true, role: "member" });
    expect(await repo.lookupAllowedEmail(t.db, "friend@example.com")).toEqual({ role: "member", gmailBeta: true, spotify: false });
    expect(await repo.listAllowedEmails(t.db)).toHaveLength(1);
    await repo.allowEmail(t.db, { email: "boss@example.com", role: "owner" });
    expect((await repo.lookupAllowedEmail(t.db, "boss@example.com"))?.role).toBe("owner");
  });
  it("keeps who may use Spotify next to the Gmail trial, and changing one leaves the other", async () => {
    await repo.allowEmail(t.db, { email: "music@example.com", spotify: true });
    expect(await repo.lookupAllowedEmail(t.db, "music@example.com")).toEqual({ role: "member", gmailBeta: false, spotify: true });
    await repo.allowEmail(t.db, { email: "music@example.com", gmailBeta: true, spotify: true });
    expect(await repo.lookupAllowedEmail(t.db, "music@example.com")).toEqual({ role: "member", gmailBeta: true, spotify: true });
    expect((await repo.listAllowedEmails(t.db)).find((g) => g.email === "music@example.com")).toMatchObject({ gmailBeta: true, spotify: true });
    await repo.removeAllowedEmail(t.db, "music@example.com");
  });
  it("refuses what is not an address or a role", async () => {
    for (const bad of ["", "no-at-sign", "a@b", "two words@example.com", "x".repeat(260) + "@example.com"]) {
      await expect(repo.allowEmail(t.db, { email: bad })).rejects.toBeInstanceOf(InvalidError);
    }
    await expect(repo.allowEmail(t.db, { email: "ok@example.com", role: "admin" as never })).rejects.toBeInstanceOf(InvalidError);
    expect(await repo.lookupAllowedEmail(t.db, "not an address")).toBeNull();
  });
  it("treats SQL in an address as plain text", async () => {
    await expect(repo.allowEmail(t.db, { email: "x'); drop table allowed_emails; --@example.com" })).rejects.toBeInstanceOf(InvalidError);
    expect((await repo.listAllowedEmails(t.db)).length).toBeGreaterThan(0);
  });
  it("removes an address, once", async () => {
    expect(await repo.removeAllowedEmail(t.db, "FRIEND@example.com")).toBe(true);
    expect(await repo.removeAllowedEmail(t.db, "friend@example.com")).toBe(false);
    expect(await repo.lookupAllowedEmail(t.db, "friend@example.com")).toBeNull();
  });
  it("cannot be read or changed by the app role directly, only through the functions", async () => {
    await expect(t.db.execute(sql`select * from allowed_emails`)).rejects.toThrow();
    await expect(t.db.execute(sql`insert into allowed_emails (email) values ('sneaky@example.com')`)).rejects.toThrow();
    await expect(t.db.execute(sql`delete from allowed_emails`)).rejects.toThrow();
    await t.asOwner();
    const rows = (await t.raw.execute(sql`select count(*)::int as n from allowed_emails where email = 'sneaky@example.com'`)).rows[0] as { n: number };
    await t.asApp();
    expect(rows.n).toBe(0);
  });
  it("keeps the table's own rules: lower case and a real role", async () => {
    await t.asOwner();
    await expect(t.raw.execute(sql`insert into allowed_emails (email) values ('UPPER@example.com')`)).rejects.toThrow();
    await expect(t.raw.execute(sql`insert into allowed_emails (email, role) values ('r@example.com', 'root')`)).rejects.toThrow();
    await t.asApp();
  });
});

/* ---------- the migrations can be run again, and rolled back ---------- */

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";

const MIGRATIONS = path.join(process.cwd(), "drizzle");
const statements = (file: string) => fs.readFileSync(path.join(MIGRATIONS, file), "utf8").split("--> statement-breakpoint").filter((x) => x.replace(/--.*$/gm, "").trim());

describe("migrations 0009-0010", () => {
  it("can be run again by hand without error", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    // the functions of 0010 were replaced by 0028 (other columns), so only what is still the same is run again
    for (const file of ["0009_allowed_emails.sql", "0010_allowed_emails_functions.sql"]) for (const statement of statements(file).filter((x) => !/FUNCTION/.test(x))) await db.execute(sql.raw(statement));
    await client.close();
  }, 60_000);

  it("are undone by the rollback script, which can be run twice", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const down = fs.readFileSync(path.join(MIGRATIONS, "rollback", "0009_allowed_emails.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(((await db.execute(sql`select to_regclass('public.allowed_emails') as r`)).rows[0] as { r: string | null }).r).toBeNull();
    expect(((await db.execute(sql`select to_regproc('nexus_allowed_email') as f`)).rows[0] as { f: string | null }).f).toBeNull();
    const cols = (await db.execute(sql`select column_name from information_schema.columns where table_name = 'user_settings'`)).rows as { column_name: string }[];
    expect(cols.map((c) => c.column_name)).not.toContain("tz");
    await client.close();
  }, 60_000);
});

describe("migration 0028 (Spotify access on the guest list)", () => {
  it("is undone by the rollback script, which can be run twice, and the old functions are back", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const columns = async () => ((await db.execute(sql`select column_name from information_schema.columns where table_name = 'allowed_emails'`)).rows as { column_name: string }[]).map((c) => c.column_name);
    expect(await columns()).toContain("spotify");
    const down = fs.readFileSync(path.join(MIGRATIONS, "rollback", "0028_spotify_access.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await columns()).not.toContain("spotify");
    await db.execute(sql`select nexus_allow_email('a@example.com', 'member', true, 'x')`);
    expect((await db.execute(sql`select role, gmail_beta from nexus_allowed_email('a@example.com')`)).rows[0]).toMatchObject({ role: "member", gmail_beta: true });
    expect((await db.execute(sql`select email, gmail_beta from nexus_admin_people()`)).rows).toHaveLength(1);
    await client.close();
  }, 60_000);
});
