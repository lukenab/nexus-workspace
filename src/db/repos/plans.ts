import { and, asc, eq, gt, inArray, or, sql, type SQL } from "drizzle-orm";
import { ConflictError, NotFoundError } from "@/db/errors";
import { notes, planSubtasks, planTasks, subjects, taskNoteLinks } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { live } from "@/db/scope";
import { isUuid, withUser } from "@/db/with-user";
import type { PlanPriority, PlanStatus, PlanTask, SubTask } from "@/types/nexus";

/** A task without its id; `links` are note ids (uuids), `date` is 'YYYY-MM-DD' or ''. Archive and delete times are set by the archive functions, not here. */
export type TaskInput = Omit<PlanTask, "id" | "archivedAt" | "deletedAt">;
/** A task as the API sends it: with when it last changed (for `expectedUpdatedAt`) and its archive and delete times. */
export type TaskRecord = PlanTask & { updatedAt: string; archivedAt: string | null; deletedAt: string | null };

type TaskRow = typeof planTasks.$inferSelect;

async function hydrate(tx: Tx, userId: string, rows: TaskRow[]): Promise<TaskRecord[]> {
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
    subjectId: r.subjectId,
    status: r.status as PlanStatus,
    prio: r.prio as PlanPriority,
    statusKey: r.statusKey,
    prioKey: r.prioKey,
    date: r.dueDate ?? "",
    time: r.dueTime,
    remind: r.remindMin,
    estimate: r.estimateMin,
    note: r.note,
    star: r.starred,
    subs: subs.filter((s) => s.taskId === r.id).map((s) => ({ t: s.text, done: s.done })),
    links: links.filter((l) => l.taskId === r.id).map((l) => l.noteId),
    doneAt: r.doneAt ? r.doneAt.toISOString() : null,
    updatedAt: r.updatedAt.toISOString(),
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    deletedAt: r.deletedAt ? r.deletedAt.toISOString() : null,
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

/** A task's subject must be this person's (or none); anything else is "not found". */
async function assertOwnSubject(tx: Tx, userId: string, subjectId: string | null | undefined) {
  if (subjectId === null || subjectId === undefined) return;
  if (!isUuid(subjectId)) throw new NotFoundError("subject");
  const found = await tx.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.userId, userId), eq(subjects.id, subjectId)));
  if (!found.length) throw new NotFoundError("subject");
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

export async function listTasks(db: Db, userId: string): Promise<TaskRecord[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(planTasks).where(and(eq(planTasks.userId, userId), live(planTasks))).orderBy(asc(planTasks.position), asc(planTasks.createdAt));
    return hydrate(tx, userId, rows);
  });
}

/** null when the task does not exist for this person (answer 404). */
export async function getTask(db: Db, userId: string, id: string): Promise<TaskRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(planTasks).where(and(eq(planTasks.id, id), eq(planTasks.userId, userId), live(planTasks)));
    return (await hydrate(tx, userId, rows))[0] ?? null;
  });
}

export type TaskPage = { items: TaskRecord[]; nextCursor: string | null };

/**
 * The person's tasks a page at a time, in a stable order (position, then id) with a keyset cursor. `scope: "live"` is what the
 * pages show; `"all"` also returns archived and deleted ones (the browser needs them for Lưu trữ and for undo).
 */
export async function listTasksPage(db: Db, userId: string, opts: { scope?: "live" | "all"; limit?: number; cursor?: string | null } = {}): Promise<TaskPage> {
  const limit = Math.min(Math.max(1, Math.floor(opts.limit ?? 50)), 100);
  const [cp, cid] = (opts.cursor ?? "").split("|");
  const after = cp !== undefined && /^\d+$/.test(cp) && isUuid(cid) ? or(gt(planTasks.position, Number(cp)), and(eq(planTasks.position, Number(cp)), gt(planTasks.id, cid))) : undefined;
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(planTasks)
      .where(and(eq(planTasks.userId, userId), opts.scope === "all" ? undefined : live(planTasks), after))
      .orderBy(asc(planTasks.position), asc(planTasks.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return { items: await hydrate(tx, userId, page), nextCursor: rows.length > limit && last ? `${last.position}|${last.id}` : null };
  });
}

export async function createTask(db: Db, userId: string, input: TaskInput, opts: { id?: string } = {}): Promise<TaskRecord> {
  if (opts.id !== undefined && !isUuid(opts.id)) throw new NotFoundError("id");
  try {
    return await createTaskIn(db, userId, input, opts);
  } catch (e) {
    // an id that is already used (by anybody) is a conflict, not a crash
    const code = (x: unknown) => (x && typeof x === "object" && "code" in x ? (x as { code?: unknown }).code : undefined);
    if (code(e) === "23505" || code((e as { cause?: unknown } | null)?.cause) === "23505") throw new ConflictError();
    throw e;
  }
}

async function createTaskIn(db: Db, userId: string, input: TaskInput, opts: { id?: string }): Promise<TaskRecord> {
  return withUser(db, userId, async (tx) => {
    await assertOwnNotes(tx, userId, input.links);
    await assertOwnSubject(tx, userId, input.subjectId);
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${planTasks.position}), 0) + 1` })
      .from(planTasks)
      .where(eq(planTasks.userId, userId));
    const [row] = await tx
      .insert(planTasks)
      .values({
        ...(opts.id ? { id: opts.id } : {}),
        userId,
        title: input.title,
        subjectId: input.subjectId,
        status: input.status,
        prio: input.prio,
        statusKey: input.statusKey ?? null,
        prioKey: input.prioKey ?? null,
        dueDate: input.date || null,
        dueTime: input.time,
        remindMin: input.remind ?? null,
        estimateMin: input.estimate ?? null,
        note: input.note,
        starred: input.star,
        // a task made as Xong is finished now, unless the browser says when
        doneAt: input.status === "done" ? (input.doneAt ? new Date(input.doneAt) : new Date()) : null,
        position: Number(next),
      })
      .returning();
    await replaceChildren(tx, userId, row.id, { subs: input.subs, links: input.links });
    return (await hydrate(tx, userId, [row]))[0];
  });
}

/**
 * Changes the given fields (`subs` and `links` replace the whole list). null when the task is not this person's. With
 * `expectedUpdatedAt` (what the client last saw) the change is refused with a ConflictError when the task changed since.
 */
export async function updateTask(db: Db, userId: string, id: string, patch: Partial<TaskInput>, opts: { expectedUpdatedAt?: string } = {}): Promise<TaskRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    if (opts.expectedUpdatedAt !== undefined) {
      const [current] = await tx.select({ at: planTasks.updatedAt }).from(planTasks).where(and(eq(planTasks.id, id), eq(planTasks.userId, userId), live(planTasks))).for("update");
      if (!current) return null;
      const sent = new Date(opts.expectedUpdatedAt).getTime();
      if (Number.isNaN(sent) || current.at.getTime() !== sent) throw new ConflictError();
    }
    if (patch.links) await assertOwnNotes(tx, userId, patch.links);
    await assertOwnSubject(tx, userId, patch.subjectId);
    const set: Partial<Omit<typeof planTasks.$inferInsert, "doneAt">> & { doneAt?: Date | SQL | null } = { updatedAt: new Date() };
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.subjectId !== undefined) set.subjectId = patch.subjectId;
    if (patch.status !== undefined) {
      set.status = patch.status;
      // Becoming Xong stamps the time (kept if it already was), leaving it clears it; a browser that says when wins.
      if (patch.doneAt === undefined) set.doneAt = patch.status === "done" ? sql`coalesce(${planTasks.doneAt}, now())` : null;
    }
    if (patch.doneAt !== undefined) set.doneAt = patch.doneAt ? new Date(patch.doneAt) : null;
    if (patch.prio !== undefined) set.prio = patch.prio;
    if (patch.statusKey !== undefined) set.statusKey = patch.statusKey;
    if (patch.prioKey !== undefined) set.prioKey = patch.prioKey;
    if (patch.date !== undefined) set.dueDate = patch.date || null;
    if (patch.time !== undefined) set.dueTime = patch.time;
    if (patch.remind !== undefined) set.remindMin = patch.remind;
    if (patch.estimate !== undefined) set.estimateMin = patch.estimate;
    if (patch.note !== undefined) set.note = patch.note;
    if (patch.star !== undefined) set.starred = patch.star;
    const [row] = await tx.update(planTasks).set(set).where(and(eq(planTasks.id, id), eq(planTasks.userId, userId), live(planTasks))).returning();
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

export type ImportTask = TaskInput & { localId: string; archivedAt?: string | null; deletedAt?: string | null };

/**
 * Brings tasks that exist only in the owner's browser into their account, once: one transaction, at most 500, each with a new
 * uuid. A subject that is not this person's becomes "no subject"; a link to a note that is not theirs is dropped. Returns the new id for each local id.
 */
export async function importTasks(db: Db, userId: string, items: ImportTask[]): Promise<{ localId: string; id: string }[]> {
  return withUser(db, userId, async (tx) => {
    const own = new Set((await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.userId, userId))).map((s) => s.id));
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${planTasks.position}), 0) + 1` })
      .from(planTasks)
      .where(eq(planTasks.userId, userId));
    const ownNotes = new Set((await tx.select({ id: notes.id }).from(notes).where(eq(notes.userId, userId))).map((n) => n.id));
    let position = Number(next);
    const out: { localId: string; id: string }[] = [];
    for (const item of items.slice(0, 500)) {
      const [row] = await tx
        .insert(planTasks)
        .values({
          userId,
          title: item.title,
          subjectId: item.subjectId && own.has(item.subjectId) ? item.subjectId : null,
          status: item.status,
          prio: item.prio,
          statusKey: item.statusKey ?? null,
          prioKey: item.prioKey ?? null,
          dueDate: item.date || null,
          dueTime: item.time,
          remindMin: item.remind ?? null,
          estimateMin: item.estimate ?? null,
          note: item.note,
          starred: item.star,
          doneAt: item.doneAt ? new Date(item.doneAt) : null,
          position: position++,
          archivedAt: item.archivedAt ? new Date(item.archivedAt) : null,
          deletedAt: item.deletedAt ? new Date(item.deletedAt) : null,
        })
        .returning({ id: planTasks.id });
      await replaceChildren(tx, userId, row.id, { subs: item.subs, links: item.links.filter((l) => ownNotes.has(l)) });
      out.push({ localId: item.localId, id: row.id });
    }
    return out;
  });
}
