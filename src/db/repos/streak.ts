import { eq } from "drizzle-orm";
import { streakState } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";
import { INITIAL_STREAK, type StreakMark, type StreakState } from "@/lib/streak";

const toState = (r: typeof streakState.$inferSelect): StreakState => ({
  count: r.count,
  best: r.best,
  lastCountedDay: r.lastCountedDay ?? "",
  day: r.day ?? "",
  todayTaskIds: r.todayTaskIds,
  history: r.history as Record<string, StreakMark>,
  restoreMonth: r.restoreMonth,
  restoreUsed: r.restoreUsed,
  pending: r.pending ?? null,
});

/** The person's streak (the empty one before anything was counted). */
export async function getStreak(db: Db, userId: string): Promise<StreakState> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(streakState).where(eq(streakState.userId, userId));
    return row ? toState(row) : { ...INITIAL_STREAK };
  });
}

/** Replaces the person's streak (one row per person). */
export async function saveStreak(db: Db, userId: string, state: StreakState): Promise<void> {
  const values = {
    userId,
    count: state.count,
    best: state.best,
    lastCountedDay: state.lastCountedDay || null,
    day: state.day || null,
    todayTaskIds: state.todayTaskIds,
    history: state.history,
    restoreMonth: state.restoreMonth,
    restoreUsed: state.restoreUsed,
    pending: state.pending,
    updatedAt: new Date(),
  };
  await withUser(db, userId, (tx) => tx.insert(streakState).values(values).onConflictDoUpdate({ target: streakState.userId, set: values }));
}
