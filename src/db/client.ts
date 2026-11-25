import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import type { Db } from "@/db/types";

/** True when DATABASE_URL (the app's limited role, see docs/database.md) is set. Without it the app runs on localStorage only. */
export const databaseConfigured = (env: Record<string, string | undefined> = process.env): boolean => Boolean(env.DATABASE_URL);

const globalForPool = globalThis as unknown as { __nexusPool?: Pool };

/** The shared connection pool (kept on globalThis so dev hot reloads do not open a new one each time). Never logs the URL. */
export function getDb(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  globalForPool.__nexusPool ??= new Pool({ connectionString: url, max: 5 });
  return drizzle(globalForPool.__nexusPool, { schema }) as unknown as Db;
}
