import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { NotFoundError } from "@/db/errors";
import { notes, planCourses, planSubtasks, planTasks, taskNoteLinks } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";
import type { PlanPriority, PlanStatus, PlanTask, SubTask } from "@/types/nexus";

/** A task without its id; `links` are note ids (uuids), `date` is 'YYYY-MM-DD' or ''. */
export type TaskInput = Omit<PlanTask, "id">;

type TaskRow = typeof planTasks.$inferSelect;

async function hydrate(tx: Tx, userId: string, rows: TaskRow[]): Promise<PlanTask[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const subs = await tx
    .select()
    .from(planSubtasks)
    .where(and(eq(planSubtasks.userId, userId), inArray(planSubtasks.taskId, ids)))
    .orderBy(asc(planSubtasks.position));
  const links = await tx
    .select()
    .from(taskNoteLinks)
    .where(and(eq(taskNoteLinks.userId, userId), inArray(taskNoteLinks.taskId, ids)));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    course: r.course,
    status: r.status as PlanStatus,
    prio: r.prio as PlanPriority,
    date: r.dueDate ?? "",
    time: r.dueTime,
    note: r.note,
    star: r.starred,
    subs: subs.filter((s) => s.taskId === r.id).map((s) => ({ t: s.text, done: s.done })),
    links: links.filter((l) => l.taskId === r.id).map((l) => l.noteId),
  }));
}

/** Every linked note must be this person's; anything else is "not found". */
async function assertOwnNotes(tx: Tx, userId: string, noteIds: string[]) {
  const wanted = [...new Set(noteIds)];
  if (!wanted.length) return;
  if (!wanted.every(isUuid)) throw new NotFoundError("note");
  const found = await tx.select({ id: notes.id }).from(notes).where(and(eq(notes.userId, userId), inArray(notes.id, wanted)));
  if (found.length !== wanted.length) throw new NotFoundError("note");
}

async function replaceChildren(tx: Tx, userId: string, taskId: string, parts: { subs?: SubTask[]; links?: string[] }) {
  if (parts.subs) {
    await tx.delete(planSubtasks).where(and(eq(planSubtasks.taskId, taskId), eq(planSubtasks.userId, userId)));
    if (parts.subs.length) {
      await tx.insert(planSubtasks).values(parts.subs.map((s, position) => ({ userId, taskId, position, text: s.t, done: s.done })));
    }
  }
  if (parts.links) {
    await tx.delete(taskNoteLinks).where(and(eq(taskNoteLinks.taskId, taskId), eq(taskNoteLinks.userId, userId)));
    const unique = [...new Set(parts.links)];
    if (unique.length) await tx.insert(taskNoteLinks).values(unique.map((noteId) => ({ userId, taskId, noteId })));
  }
}

export async function listTasks(db: Db, userId: string): Promise<PlanTask[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(planTasks).where(eq(planTasks.userId, userId)).orderBy(asc(planTasks.position), asc(planTasks.createdAt));
    return hydrate(tx, userId, rows);
  });
}

/** null when the task does not exist for this person (answer 404). */
export async function getTask(db: Db, userId: string, id: string): Promise<PlanTask | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(planTasks).where(and(eq(planTasks.id, id), eq(planTasks.userId, userId)));
    return (await hydrate(tx, userId, rows))[0] ?? null;
  });
}

export async function createTask(db: Db, userId: string, input: TaskInput): Promise<PlanTask> {
  return withUser(db, userId, async (tx) => {
    await assertOwnNotes(tx, userId, input.links);
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${planTasks.position}), 0) + 1` })
      .from(planTasks)
      .where(eq(planTasks.userId, userId));
    const [row] = await tx
      .insert(planTasks)
      .values({
        userId,
        title: input.title,
        course: input.course,
        status: input.status,
        prio: input.prio,
        dueDate: input.date || null,
        dueTime: input.time,
        note: input.note,
        starred: input.star,
        position: Number(next),
      })
      .returning();
    await replaceChildren(tx, userId, row.id, { subs: input.subs, links: input.links });
    return (await hydrate(tx, userId, [row]))[0];
  });
}

/** Changes the given fields (`subs` and `links` replace the whole list). null when the task is not this person's. */
export async function updateTask(db: Db, userId: string, id: string, patch: Partial<TaskInput>): Promise<PlanTask | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    if (patch.links) await assertOwnNotes(tx, userId, patch.links);
    const set: Partial<typeof planTasks.$inferInsert> = { updatedAt: new Date() };
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.course !== undefined) set.course = patch.course;
    if (patch.status !== undefined) set.status = patch.status;
    if (patch.prio !== undefined) set.prio = patch.prio;
    if (patch.date !== undefined) set.dueDate = patch.date || null;
    if (patch.time !== undefined) set.dueTime = patch.time;
    if (patch.note !== undefined) set.note = patch.note;
    if (patch.star !== undefined) set.starred = patch.star;
    const [row] = await tx.update(planTasks).set(set).where(and(eq(planTasks.id, id), eq(planTasks.userId, userId))).returning();
    if (!row) return null;
    await replaceChildren(tx, userId, id, { subs: patch.subs, links: patch.links });
    return (await hydrate(tx, userId, [row]))[0];
  });
}

/** true when a task was deleted. */
export async function deleteTask(db: Db, userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(planTasks).where(and(eq(planTasks.id, id), eq(planTasks.userId, userId))).returning({ id: planTasks.id });
    return gone.length > 0;
  });
}

export async function listCourses(db: Db, userId: string): Promise<string[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select({ name: planCourses.name }).from(planCourses).where(eq(planCourses.userId, userId)).orderBy(asc(planCourses.createdAt));
    return rows.map((r) => r.name);
  });
}

export async function addCourse(db: Db, userId: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  await withUser(db, userId, (tx) => tx.insert(planCourses).values({ userId, name: trimmed }).onConflictDoNothing());
}

export async function removeCourse(db: Db, userId: string, name: string): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(planCourses).where(and(eq(planCourses.userId, userId), eq(planCourses.name, name))).returning({ id: planCourses.id });
    return gone.length > 0;
  });
}
