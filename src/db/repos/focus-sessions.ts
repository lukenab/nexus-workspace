import { and, asc, eq, gt, sql } from "drizzle-orm";
import { focusSessions } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";

/** One stretch of focus: the Pomodoro timer or the stopwatch of a task (db/schema.ts `focusSessions`). */
export type FocusSessionRecord = {
  id: string;
  /** The task it was for; null for a stretch with no task (and for a task that is gone: `title` still says which). */
  taskId: string | null;
  title: string;
  subjectId: string | null;
  kind: "pomodoro" | "manual";
  /** ISO time it began. */
  startedAt: string;
  seconds: number;
  /** The habit day it belongs to (it starts at 04:00). */
  day: string;
};

const toRecord = (r: typeof focusSessions.$inferSelect): FocusSessionRecord => ({
  id: r.id,
  taskId: r.taskId,
  title: r.title,
  subjectId: r.subjectId,
  kind: r.kind === "manual" ? "manual" : "pomodoro",
  startedAt: r.startedAt.toISOString(),
  seconds: r.seconds,
  day: r.day,
});

/** The last `days` days (120 by default, at most 400), oldest first. */
export async function listFocusSessions(db: Db, userId: string, opts: { days?: number } = {}): Promise<FocusSessionRecord[]> {
  const days = Math.min(Math.max(1, Math.floor(opts.days ?? 120)), 400);
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gt(focusSessions.day, sql`current_date - ${days}::int`)))
      .orderBy(asc(focusSessions.startedAt));
    return rows.map(toRecord);
  });
}

/** Adds sessions; one whose id is already there is left as it is, so the same batch can be sent twice (a browser that did not hear the answer sends it again). Returns how many were new. */
export async function addFocusSessions(db: Db, userId: string, items: FocusSessionRecord[]): Promise<number> {
  if (items.length === 0) return 0;
  return withUser(db, userId, async (tx) => {
    const added = await tx
      .insert(focusSessions)
      .values(
        items.map((i) => ({
          id: i.id,
          userId,
          taskId: i.taskId,
          title: i.title,
          subjectId: i.subjectId,
          kind: i.kind,
          startedAt: new Date(i.startedAt),
          seconds: i.seconds,
          day: i.day,
        })),
      )
      .onConflictDoNothing({ target: focusSessions.id })
      .returning({ id: focusSessions.id });
    return added.length;
  });
}

/** Deletes one of the person's sessions; false when it is not theirs or not there. */
export async function deleteFocusSession(db: Db, userId: string, id: string): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(focusSessions).where(and(eq(focusSessions.userId, userId), eq(focusSessions.id, id))).returning({ id: focusSessions.id });
    return gone.length > 0;
  });
}
