import { and, asc, eq, gte, isNotNull, lte, ne, sql } from "drizzle-orm";
import { deviceKeys, planTasks } from "@/db/schema";
import { live } from "@/db/scope";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";

export type DeviceKeyState = { connected: boolean; createdAt: string | null; lastUsedAt: string | null };

export async function deviceKeyState(db: Db, userId: string): Promise<DeviceKeyState> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(deviceKeys).where(eq(deviceKeys.userId, userId));
    return { connected: Boolean(row), createdAt: row?.createdAt.toISOString() ?? null, lastUsedAt: row?.lastUsedAt?.toISOString() ?? null };
  });
}

/** Keeps the hash of a new key; the one before it (if any) stops working at once. */
export async function saveDeviceKey(db: Db, userId: string, keyHash: string): Promise<void> {
  await withUser(db, userId, (tx) =>
    tx
      .insert(deviceKeys)
      .values({ userId, keyHash })
      .onConflictDoUpdate({ target: deviceKeys.userId, set: { keyHash, createdAt: sql`now()`, lastUsedAt: null } }),
  );
}

export async function deleteDeviceKey(db: Db, userId: string): Promise<void> {
  await withUser(db, userId, (tx) => tx.delete(deviceKeys).where(eq(deviceKeys.userId, userId)));
}

/** Whose key this is (and notes that it was used), or null. The one place a person is found without a session. */
export async function personOfDeviceKey(db: Db, keyHash: string): Promise<{ userId: string; email: string } | null> {
  const res = await db.execute(sql`select user_id, email from nexus_device_key_person(${keyHash})`);
  const row = res.rows[0] as { user_id: string; email: string } | undefined;
  return row ? { userId: row.user_id, email: row.email } : null;
}

export type DeviceTask = { id: string; title: string; date: string; time: string; remind: number | null; prio: string };

/** The tasks with a day that are still to do, from 30 days ago to 60 days ahead, soonest first: only what a reminder needs (no notes, links or subtasks). */
export async function deviceTasks(db: Db, userId: string, now: Date = new Date()): Promise<DeviceTask[]> {
  const day = (offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select({ id: planTasks.id, title: planTasks.title, date: planTasks.dueDate, time: planTasks.dueTime, remind: planTasks.remindMin, prio: planTasks.prio })
      .from(planTasks)
      .where(and(eq(planTasks.userId, userId), live(planTasks), ne(planTasks.status, "done"), isNotNull(planTasks.dueDate), gte(planTasks.dueDate, day(-30)), lte(planTasks.dueDate, day(60))))
      .orderBy(asc(planTasks.dueDate), asc(planTasks.dueTime), asc(planTasks.id))
      .limit(300);
    return rows.map((r) => ({ ...r, date: r.date ?? "" }));
  });
}
