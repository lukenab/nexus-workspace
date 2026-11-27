import { and, asc, eq, gt, sql } from "drizzle-orm";
import { InvalidError, NotFoundError } from "@/db/errors";
import { focusTally } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";

/** Minutes of focus (the Pomodoro timer) per day: the number behind "đã tập trung bao lâu" in Nexa's summary. */
export type FocusRecord = { day: string; minutes: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isRealDay = (day: string) => DAY.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

/** The last `days` days (60 by default). */
export async function listFocus(db: Db, userId: string, opts: { days?: number } = {}): Promise<FocusRecord[]> {
  const days = Math.min(Math.max(1, Math.floor(opts.days ?? 60)), 400);
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select({ day: sql<string>`${focusTally.day}::text`, minutes: focusTally.minutes })
      .from(focusTally)
      .where(and(eq(focusTally.userId, userId), gt(focusTally.day, sql`current_date - ${days}::int`)))
      .orderBy(asc(focusTally.day));
    return rows.map((r) => ({ day: r.day, minutes: Number(r.minutes) }));
  });
}

/** Sets the minutes of one day (0 removes it; at most 24 hours). */
export async function setFocus(db: Db, userId: string, entry: FocusRecord): Promise<void> {
  if (!isRealDay(entry.day)) throw new NotFoundError("day");
  if (!Number.isInteger(entry.minutes) || entry.minutes < 0 || entry.minutes > 1440) throw new InvalidError("minutes", "Số phút không hợp lệ.");
  await withUser(db, userId, async (tx) => {
    if (entry.minutes === 0) {
      await tx.delete(focusTally).where(and(eq(focusTally.userId, userId), eq(focusTally.day, entry.day)));
      return;
    }
    await tx
      .insert(focusTally)
      .values({ userId, day: entry.day, minutes: entry.minutes })
      .onConflictDoUpdate({ target: [focusTally.userId, focusTally.day], set: { minutes: entry.minutes } });
  });
}
