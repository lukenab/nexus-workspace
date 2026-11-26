import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { habitLogs, habits } from "@/db/schema";
import type { Db } from "@/db/types";
import { live, notDeleted } from "@/db/scope";
import { isUuid, withUser } from "@/db/with-user";

/** Same shape as the client's Habit (types/habits.ts), with `archivedAt` as an ISO string. */
export type HabitRecord = {
  id: string;
  name: string;
  color: string;
  days: number[];
  target: number;
  unit: string;
  log: Record<string, number>;
  archivedAt?: string;
};
export type HabitInput = Pick<HabitRecord, "name" | "color" | "days" | "target" | "unit">;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const toRecord = (h: typeof habits.$inferSelect, logs: (typeof habitLogs.$inferSelect)[]): HabitRecord => ({
  id: h.id,
  name: h.name,
  color: h.color,
  days: [...h.days].sort((a, b) => a - b),
  target: h.target,
  unit: h.unit,
  log: Object.fromEntries(logs.filter((l) => l.habitId === h.id).map((l) => [l.day, l.value])),
  ...(h.archivedAt ? { archivedAt: h.archivedAt.toISOString() } : {}),
});

/**
 * The habits in use. `includeArchived` also returns the ones put away, with their whole history: progress and the streak
 * keep counting a habit's past while it is archived. Deleted habits are never returned.
 */
export async function listHabits(db: Db, userId: string, opts: { includeArchived?: boolean } = {}): Promise<HabitRecord[]> {
  return withUser(db, userId, async (tx) => {
    const scope = opts.includeArchived ? notDeleted(habits) : live(habits);
    const rows = await tx.select().from(habits).where(and(eq(habits.userId, userId), scope)).orderBy(asc(habits.position), asc(habits.createdAt));
    if (!rows.length) return [];
    const logs = await tx
      .select()
      .from(habitLogs)
      .where(and(eq(habitLogs.userId, userId), inArray(habitLogs.habitId, rows.map((r) => r.id))));
    return rows.map((r) => toRecord(r, logs));
  });
}

export async function getHabit(db: Db, userId: string, id: string): Promise<HabitRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(habits).where(and(eq(habits.id, id), eq(habits.userId, userId), live(habits)));
    if (!row) return null;
    const logs = await tx.select().from(habitLogs).where(and(eq(habitLogs.userId, userId), eq(habitLogs.habitId, id)));
    return toRecord(row, logs);
  });
}

export async function createHabit(db: Db, userId: string, input: HabitInput): Promise<HabitRecord> {
  return withUser(db, userId, async (tx) => {
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${habits.position}), 0) + 1` })
      .from(habits)
      .where(eq(habits.userId, userId));
    const [row] = await tx
      .insert(habits)
      .values({ userId, name: input.name, color: input.color, days: input.days, target: input.target, unit: input.target > 0 ? input.unit : "", position: Number(next) })
      .returning();
    return toRecord(row, []);
  });
}

/** null when the habit is not this person's. */
export async function updateHabit(db: Db, userId: string, id: string, patch: Partial<HabitInput>): Promise<HabitRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const set: Partial<typeof habits.$inferInsert> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.color !== undefined) set.color = patch.color;
    if (patch.days !== undefined) set.days = patch.days;
    if (patch.target !== undefined) set.target = patch.target;
    if (patch.unit !== undefined) set.unit = patch.unit;
    if (patch.target === 0) set.unit = "";
    const rows = Object.keys(set).length
      ? await tx.update(habits).set(set).where(and(eq(habits.id, id), eq(habits.userId, userId), live(habits))).returning()
      : await tx.select().from(habits).where(and(eq(habits.id, id), eq(habits.userId, userId), live(habits)));
    const row = rows[0];
    if (!row) return null;
    const logs = await tx.select().from(habitLogs).where(and(eq(habitLogs.userId, userId), eq(habitLogs.habitId, id)));
    return toRecord(row, logs);
  });
}

export async function deleteHabit(db: Db, userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(habits).where(and(eq(habits.id, id), eq(habits.userId, userId))).returning({ id: habits.id });
    return gone.length > 0;
  });
}

/** Records `value` for a day (0 or less clears it). false when the habit is not this person's or the day is not 'YYYY-MM-DD'. */
export async function setHabitLog(db: Db, userId: string, habitId: string, day: string, value: number): Promise<boolean> {
  if (!isUuid(habitId) || !DAY.test(day)) return false;
  return withUser(db, userId, async (tx) => {
    const [own] = await tx.select({ id: habits.id }).from(habits).where(and(eq(habits.id, habitId), eq(habits.userId, userId), live(habits)));
    if (!own) return false;
    if (value <= 0) {
      await tx.delete(habitLogs).where(and(eq(habitLogs.userId, userId), eq(habitLogs.habitId, habitId), eq(habitLogs.day, day)));
    } else {
      await tx
        .insert(habitLogs)
        .values({ userId, habitId, day, value: Math.round(value) })
        .onConflictDoUpdate({ target: [habitLogs.userId, habitLogs.habitId, habitLogs.day], set: { value: Math.round(value) } });
    }
    return true;
  });
}
