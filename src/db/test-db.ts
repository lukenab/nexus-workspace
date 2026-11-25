import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import * as schema from "@/db/schema";
import type { Db } from "@/db/types";

/**
 * An in-memory Postgres (PGlite, the real engine compiled to WebAssembly) with the project's migrations applied.
 * PGlite starts as a superuser, who skips row level security, so the tests switch to the app's limited role
 * `nexus_app` with `asApp()`; `asOwner()` goes back for setup and for checking what is really stored.
 */
export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.execute(sql`grant usage on schema public to nexus_app`);
  const asApp = () => db.execute(sql`set role nexus_app`);
  const asOwner = () => db.execute(sql`reset role`);
  await asApp();
  return { db: db as unknown as Db, raw: db, client, asApp, asOwner, close: () => client.close() };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;
