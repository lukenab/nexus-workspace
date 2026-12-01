import { eq, sql } from "drizzle-orm";
import { WELCOME_DECKS, WELCOME_HABITS, WELCOME_NOTE, WELCOME_TASKS } from "@/data/welcome-sample";
import { deckItems, decks, habits, notes, planSubtasks, planTasks, sampleRows, taskNoteLinks } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { withUser } from "@/db/with-user";

/**
 * The sample data of a new person (data/welcome-sample.ts) and what the page does with it: it is created once, when they first sign in
 * (db/onboarding.ts), the rows are listed in `sample_rows`, "Xóa dữ liệu mẫu" puts exactly those rows away and forgets the list. The rows
 * are ordinary ones in their own tables, so the rest of the app does not know about samples; only the admin numbers leave them out.
 */

const VN_HOURS = 7;
const DAY_MS = 86_400_000;
/** The day `offset` days from `now` in Vietnam, 'YYYY-MM-DD' (the zone every new person starts with). */
export const welcomeDay = (now: Date, offset = 0) => new Date(now.getTime() + VN_HOURS * 3_600_000 + offset * DAY_MS).toISOString().slice(0, 10);

/** Creates the sample rows for the person `tx` is set up for, and lists them. Nothing is checked here: the caller does it once. */
export async function seedSample(tx: Tx, userId: string, now: Date = new Date()): Promise<void> {
  const listed: { userId: string; tableName: "plan_tasks" | "notes" | "habits" | "decks"; rowId: string }[] = [];
  const today = welcomeDay(now);

  const [note] = await tx.insert(notes).values({ userId, categoryId: null, title: WELCOME_NOTE.title, pinned: true, blocks: WELCOME_NOTE.blocks }).returning({ id: notes.id });
  listed.push({ userId, tableName: "notes", rowId: note.id });

  for (const [position, t] of WELCOME_TASKS.entries()) {
    const [row] = await tx
      .insert(planTasks)
      .values({ userId, title: t.title, subjectId: null, status: t.status, prio: t.prio, dueDate: welcomeDay(now, t.dayOffset), dueTime: t.time, note: t.note, starred: t.starred, position: position + 1 })
      .returning({ id: planTasks.id });
    listed.push({ userId, tableName: "plan_tasks", rowId: row.id });
    if (t.subs.length) await tx.insert(planSubtasks).values(t.subs.map((s, i) => ({ userId, taskId: row.id, position: i, text: s.text, done: s.done })));
    if (t.linksToNote) await tx.insert(taskNoteLinks).values({ userId, taskId: row.id, noteId: note.id });
  }

  for (const [position, h] of WELCOME_HABITS.entries()) {
    const [row] = await tx.insert(habits).values({ userId, name: h.name, color: h.color, days: h.days, target: h.target, unit: h.unit, position: position + 1 }).returning({ id: habits.id });
    listed.push({ userId, tableName: "habits", rowId: row.id });
  }

  for (const d of WELCOME_DECKS) {
    const [deck] = await tx.insert(decks).values({ userId, subjectId: null, title: d.title, kind: d.kind }).returning({ id: decks.id });
    listed.push({ userId, tableName: "decks", rowId: deck.id });
    await tx.insert(deckItems).values(
      d.items.map((i, position) => ({
        userId,
        deckId: deck.id,
        position,
        question: i.q,
        answer: i.opts && i.ans !== undefined ? i.opts[i.ans] : (i.a ?? ""),
        options: i.opts ?? null,
        answerIndex: i.ans ?? null,
        explanation: i.ex ?? null,
        ease: 2.5,
        intervalDays: 0,
        dueDate: today,
      })),
    );
  }

  await tx.insert(sampleRows).values(listed);
}

/** True while any of the person's sample rows is still in use (not put away, not deleted): the page shows "Xóa dữ liệu mẫu" then. */
export async function hasSample(db: Db, userId: string): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const res = await tx.execute(sql`
      select exists (
        select 1 from sample_rows s
        where s.user_id = ${userId} and (
          (s.table_name = 'notes' and exists (select 1 from notes x where x.user_id = s.user_id and x.id = s.row_id and x.deleted_at is null and x.archived_at is null))
          or (s.table_name = 'plan_tasks' and exists (select 1 from plan_tasks x where x.user_id = s.user_id and x.id = s.row_id and x.deleted_at is null and x.archived_at is null))
          or (s.table_name = 'habits' and exists (select 1 from habits x where x.user_id = s.user_id and x.id = s.row_id and x.deleted_at is null and x.archived_at is null))
          or (s.table_name = 'decks' and exists (select 1 from decks x where x.user_id = s.user_id and x.id = s.row_id and x.deleted_at is null and x.archived_at is null))
        )
      ) as has`);
    return Boolean((res.rows[0] as { has: boolean }).has);
  });
}

/**
 * "Xóa dữ liệu mẫu": every sample row that is not deleted yet is put away and deleted the way "Xóa vĩnh viễn" does it (hidden at once,
 * wiped by nexus_purge_deleted() after 24 hours, so the browser's own copies follow through the normal sync), and the list is forgotten.
 * What the person changed in them goes with them. Returns how many rows were removed.
 */
export async function clearSample(db: Db, userId: string): Promise<number> {
  return withUser(db, userId, async (tx) => {
    let n = 0;
    for (const table of ["plan_tasks", "notes", "habits", "decks"] as const) {
      const res = await tx.execute(sql`
        update ${sql.raw(table)} set archived_at = coalesce(archived_at, now()), deleted_at = now()
        where user_id = ${userId} and deleted_at is null
          and id in (select row_id from sample_rows where user_id = ${userId} and table_name = ${table})
        returning id`);
      n += res.rows.length;
    }
    await tx.delete(sampleRows).where(eq(sampleRows.userId, userId));
    return n;
  });
}
