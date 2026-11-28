import { getTableName, sql } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { USER_TABLES } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
afterAll(() => t.close());

const rows = async <R>(q: ReturnType<typeof sql>) => (await t.raw.execute(q)).rows as R[];

describe("schema rules", () => {
  it("every personal table has a NOT NULL user_id that cascades from users, and an index on it", () => {
    for (const table of USER_TABLES) {
      const cfg = getTableConfig(table);
      const name = getTableName(table);
      const col = cfg.columns.find((c) => c.name === "user_id");
      expect(col, `${name} has user_id`).toBeDefined();
      expect(col!.notNull, `${name}.user_id is NOT NULL`).toBe(true);
      const hasIndex = cfg.indexes.some((i) => i.config.columns[0] && "name" in i.config.columns[0] && i.config.columns[0].name === "user_id");
      const inKey = cfg.primaryKeys.some((p) => p.columns[0].name === "user_id") || cfg.columns.some((c) => c.name === "user_id" && c.primary);
      expect(hasIndex || inKey, `${name} has an index starting with user_id`).toBe(true);
    }
  });

  it("every unique constraint includes user_id", () => {
    for (const table of USER_TABLES) {
      const cfg = getTableConfig(table);
      for (const u of cfg.uniqueConstraints) {
        expect(u.columns.map((c) => c.name), `${getTableName(table)}.${u.name}`).toContain("user_id");
      }
      expect(cfg.columns.filter((c) => c.isUnique && c.name !== "user_id").map((c) => c.name)).toEqual([]);
    }
  });
});

/** RLS is enabled and has a policy here too, but is not FORCED: the admin functions of drizzle/0024 run as the table owner and read every row. */
const NOT_FORCED = ["feedback"];

describe("row level security in the database", () => {
  it("is enabled, forced and backed by a policy on every personal table", async () => {
    await t.asOwner();
    const names = USER_TABLES.map((x) => getTableName(x));
    const flags = await rows<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      sql`select relname, relrowsecurity, relforcerowsecurity from pg_class where relname in (${sql.join(names.map((n) => sql`${n}`), sql`, `)}) and relkind = 'r'`,
    );
    const policies = await rows<{ tablename: string }>(sql`select tablename from pg_policies where schemaname = 'public'`);
    await t.asApp();
    expect(flags).toHaveLength(names.length);
    for (const f of flags) {
      expect(f.relrowsecurity, `${f.relname} RLS enabled`).toBe(true);
      expect(f.relforcerowsecurity, `${f.relname} RLS forced`).toBe(!NOT_FORCED.includes(f.relname));
      expect(policies.some((p) => p.tablename === f.relname), `${f.relname} has a policy`).toBe(true);
    }
  });

  it("every table that has a user_id column is in USER_TABLES (nothing forgotten)", async () => {
    await t.asOwner();
    const withUserId = await rows<{ table_name: string }>(
      sql`select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`,
    );
    await t.asApp();
    expect(withUserId.map((r) => r.table_name).sort()).toEqual(USER_TABLES.map((x) => getTableName(x)).sort());
  });

  it("the app role is not the owner and cannot bypass row level security", async () => {
    await t.asOwner();
    const [r] = await rows<{ rolsuper: boolean; rolbypassrls: boolean }>(sql`select rolsuper, rolbypassrls from pg_roles where rolname = 'nexus_app'`);
    const owners = await rows<{ tableowner: string }>(sql`select distinct tableowner from pg_tables where schemaname = 'public'`);
    await t.asApp();
    expect(r).toEqual({ rolsuper: false, rolbypassrls: false });
    expect(owners.map((o) => o.tableowner)).not.toContain("nexus_app");
  });
});
