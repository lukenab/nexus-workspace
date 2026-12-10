import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { ConflictError, InvalidError, NotFoundError } from "@/db/errors";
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
  /** How much one tap adds, in `unit` (1 when there is no such step). */
  step: number;
  log: Record<string, number>;
  archivedAt?: string;
  /** Only listed with `scope: "all"`: the browser keeps deleted habits for 24 hours so "Hoàn tác" works. */
  deletedAt?: string;
};
/** `step` may be left out: 1. */
export type HabitInput = Pick<HabitRecord, "name" | "color" | "days" | "target" | "unit"> & { step?: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const toRecord = (h: typeof habits.$inferSelect, logs: (typeof habitLogs.$inferSelect)[]): HabitRecord => ({
  id: h.id,
  name: h.name,
  color: h.color,
  days: [...h.days].sort((a, b) => a - b),
  target: h.target,
  unit: h.unit,
  step: h.step,
  log: Object.fromEntries(logs.filter((l) => l.habitId === h.id).map((l) => [l.day, l.value])),
  ...(h.archivedAt ? { archivedAt: h.archivedAt.toISOString() } : {}),
  ...(h.deletedAt ? { deletedAt: h.deletedAt.toISOString() } : {}),
});

/** A habit is created with at most this many days of history, and a person has at most this many habits. */
export const MAX_HABITS = 200;
const codeOf = (x: unknown) => (x && typeof x === "object" && "code" in x ? (x as { code?: unknown }).code : undefined);
const isUniqueViolation = (e: unknown) => codeOf(e) === "23505" || codeOf((e as { cause?: unknown } | null)?.cause) === "23505";

/** 'YYYY-MM-DD' that is a real calendar day. */
export const isRealDay = (day: string) => DAY.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

/**
 * The habits in use. `includeArchived` also returns the ones put away, with their whole history: progress and the streak
 * keep counting a habit's past while it is archived. Deleted habits are never returned.
 */
export async function listHabits(db: Db, userId: string, opts: { includeArchived?: boolean; includeDeleted?: boolean } = {}): Promise<HabitRecord[]> {
  return withUser(db, userId, async (tx) => {
    const scope = opts.includeDeleted ? undefined : opts.includeArchived ? notDeleted(habits) : live(habits);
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

/**
 * A new habit; the client may send the uuid it already shows (an id already used, by anybody, is a ConflictError) and the days of
 * history it already has. At most 200 habits per person.
 */
export async function createHabit(db: Db, userId: string, input: HabitInput, opts: { id?: string; log?: Record<string, number> } = {}): Promise<HabitRecord> {
  if (opts.id !== undefined && !isUuid(opts.id)) throw new NotFoundError("id");
  try {
    return await withUser(db, userId, async (tx) => {
      const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(habits).where(eq(habits.userId, userId));
      if (Number(count) >= MAX_HABITS) throw new InvalidError("name", "Bạn đã có quá nhiều thói quen.");
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${habits.position}), 0) + 1` })
        .from(habits)
        .where(eq(habits.userId, userId));
      const [row] = await tx
        .insert(habits)
        .values({ ...(opts.id ? { id: opts.id } : {}), userId, name: input.name, color: input.color, days: input.days, target: input.target, unit: input.target > 0 ? input.unit : "", step: input.target > 0 ? (input.step ?? 1) : 1, position: Number(next) })
        .returning();
      const entries = Object.entries(opts.log ?? {}).filter(([day, value]) => isRealDay(day) && value > 0);
      if (entries.length) await tx.insert(habitLogs).values(entries.map(([day, value]) => ({ userId, habitId: row.id, day, value: Math.round(value) })));
      return toRecord(row, entries.map(([day, value]) => ({ userId, habitId: row.id, day, value: Math.round(value) })));
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError();
    throw e;
  }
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
    if (patch.step !== undefined) set.step = patch.step;
    if (patch.target === 0) {
      set.unit = "";
      set.step = 1;
    }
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
  if (!isUuid(habitId) || !isRealDay(day)) return false;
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

export type ImportHabit = HabitInput & { localId: string; log: Record<string, number>; archivedAt?: string | null; deletedAt?: string | null };

/**
 * Brings the habits of the owner's browser into their account, once: one transaction, at most 100, each with a new uuid and its
 * whole history, archived and deleted times kept. Returns the new id for each local id.
 */
export async function importHabits(db: Db, userId: string, items: ImportHabit[]): Promise<{ localId: string; id: string }[]> {
  return withUser(db, userId, async (tx) => {
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${habits.position}), 0) + 1` })
      .from(habits)
      .where(eq(habits.userId, userId));
    let position = Number(next);
    const out: { localId: string; id: string }[] = [];
    for (const item of items.slice(0, 100)) {
      const [row] = await tx
        .insert(habits)
        .values({
          userId,
          name: item.name,
          color: item.color,
          days: item.days,
          target: item.target,
          unit: item.target > 0 ? item.unit : "",
          step: item.target > 0 ? (item.step ?? 1) : 1,
          position: position++,
          archivedAt: item.archivedAt ? new Date(item.archivedAt) : null,
          deletedAt: item.deletedAt ? new Date(item.deletedAt) : null,
        })
        .returning({ id: habits.id });
      const entries = Object.entries(item.log).filter(([day, value]) => isRealDay(day) && value > 0);
      if (entries.length) await tx.insert(habitLogs).values(entries.map(([day, value]) => ({ userId, habitId: row.id, day, value: Math.round(value) })));
      out.push({ localId: item.localId, id: row.id });
    }
    return out;
  });
}
