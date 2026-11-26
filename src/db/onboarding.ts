import { and, eq, isNull } from "drizzle-orm";
import { NOTE_CATEGORIES } from "@/config/notes";
import { DEFAULT_QUOTE } from "@/config/plan";
import { SAMPLE_NOTES } from "@/data/sample-notes";
import { seedHabits } from "@/data/sample-habits";
import { buildSamplePlan } from "@/data/sample-plan";
import { habitLogs, habits, noteCategories, notes, planSubtasks, planTasks, streakState, taskNoteLinks, userSettings, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";
import { habitDayKey } from "@/lib/habits";

/**
 * First sign-in of a person: creates sample categories, notes, tasks (linked to those notes), habits with a little
 * history, a streak row and the quote, all for that person only. `users.onboarded_at` is claimed first in the same
 * transaction (an UPDATE that only matches while it is still null), so two sign-ins at once cannot create it twice.
 * Returns true when the data was created now, false when the person had already been set up.
 */
export async function onboardUser(db: Db, userId: string, now: Date = new Date()): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const claimed = await tx
      .update(users)
      .set({ onboardedAt: now })
      .where(and(eq(users.id, userId), isNull(users.onboardedAt)))
      .returning({ id: users.id });
    if (!claimed.length) return false;

    // Categories (sample note categories keep their order).
    const categoryRows = await tx
      .insert(noteCategories)
      .values(NOTE_CATEGORIES.map((c, position) => ({ userId, name: c.name, color: c.color, position })))
      .returning({ id: noteCategories.id, name: noteCategories.name });
    const categoryId = new Map(NOTE_CATEGORIES.map((c) => [c.id, categoryRows.find((r) => r.name === c.name)?.id ?? null]));

    // Notes, remembering which sample id became which uuid (tasks link to them).
    const noteId = new Map<string, string>();
    for (const n of SAMPLE_NOTES) {
      const [row] = await tx
        .insert(notes)
        .values({ userId, categoryId: categoryId.get(n.cat) ?? null, title: n.title, pinned: n.pinned, draft: n.draft, blocks: n.blocks })
        .returning({ id: notes.id });
      noteId.set(n.id, row.id);
    }

    // Tasks with their subtasks and note links.
    const tasks = buildSamplePlan(now);
    for (const [position, t] of tasks.entries()) {
      const [row] = await tx
        .insert(planTasks)
        .values({
          userId,
          title: t.title,
          subjectId: null, // nobody starts with ready-made subjects
          status: t.status,
          prio: t.prio,
          dueDate: t.date || null,
          dueTime: t.time,
          note: t.note,
          starred: t.star,
          position: position + 1,
        })
        .returning({ id: planTasks.id });
      if (t.subs.length) await tx.insert(planSubtasks).values(t.subs.map((s, i) => ({ userId, taskId: row.id, position: i, text: s.t, done: s.done })));
      const links = t.links.map((l) => noteId.get(l)).filter((id): id is string => Boolean(id));
      if (links.length) await tx.insert(taskNoteLinks).values(links.map((nid) => ({ userId, taskId: row.id, noteId: nid })));
    }

    // Habits and their history.
    for (const [position, h] of seedHabits(habitDayKey(now)).entries()) {
      const [row] = await tx
        .insert(habits)
        .values({ userId, name: h.name, color: h.color, days: h.days, target: h.target, unit: h.unit, position: position + 1 })
        .returning({ id: habits.id });
      const logs = Object.entries(h.log).map(([day, value]) => ({ userId, habitId: row.id, day, value }));
      if (logs.length) await tx.insert(habitLogs).values(logs);
    }

    await tx.insert(streakState).values({ userId }).onConflictDoNothing();
    await tx.insert(userSettings).values({ userId, quote: DEFAULT_QUOTE.text }).onConflictDoNothing();
    return true;
  });
}
