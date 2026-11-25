import { sql } from "drizzle-orm";
import type { Db, Tx } from "@/db/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/**
 * Runs `fn` in one transaction on which `app.user_id` is set for the transaction only
 * (`set_config(..., true)` is `SET LOCAL` with a bound value), so the row level security policies see who is asking.
 * Every repository function goes through this; `userId` comes from the session (`requireUser()`), never from the client.
 */
export async function withUser<T>(db: Db, userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!isUuid(userId)) throw new Error("withUser needs a valid user id");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return fn(tx);
  });
}
