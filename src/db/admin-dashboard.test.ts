import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS = path.join(process.cwd(), "drizzle");

describe("migration 0030 (admin dashboard)", () => {
  it("is undone by the rollback script, which can be run twice", async () => {
    const client = new PGlite();
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const exists = async () => ((await db.execute(sql`select to_regproc('nexus_admin_usage') as u, to_regproc('nexus_admin_signups') as s`)).rows[0] as { u: string | null; s: string | null });
    expect(await exists()).toMatchObject({ u: expect.any(String), s: expect.any(String) });
    const down = fs.readFileSync(path.join(MIGRATIONS, "rollback", "0030_admin_dashboard.down.sql"), "utf8");
    await client.exec(down);
    await client.exec(down);
    expect(await exists()).toEqual({ u: null, s: null });
    await client.close();
  }, 60_000);
});
