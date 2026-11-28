import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS = path.join(process.cwd(), "drizzle");

describe("migration 0029 (category and status of a message)", () => {
  it("is undone by the rollback script, which can be run twice, and the old admin list is back", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const columns = async () => ((await db.execute(sql`select column_name from information_schema.columns where table_name = 'feedback'`)).rows as { column_name: string }[]).map((c) => c.column_name);
    expect(await columns()).toEqual(expect.arrayContaining(["category", "status"]));
    const down = fs.readFileSync(path.join(MIGRATIONS, "rollback", "0029_feedback_triage.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    const left = await columns();
    expect(left).not.toContain("category");
    expect(left).not.toContain("status");
    expect(left).toContain("message");
    expect((await db.execute(sql`select to_regproc('nexus_admin_update_feedback') as f`)).rows[0]).toEqual({ f: null });
    expect(await db.execute(sql`select id, email, name, message, page, created_at from nexus_admin_feedback()`)).toBeTruthy();
    await client.close();
  }, 60_000);
});
