import { and, asc, eq, sql } from "drizzle-orm";
import { planTasks, subjects } from "@/db/schema";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { checkSubjectName, isPaletteColor, nextSubjectColor } from "@/lib/subjects";

/** Same shape as the client's Subject (types/subjects.ts), with the dates as ISO strings. */
export type SubjectRecord = { id: string; name: string; color: string; archivedAt: string | null; createdAt: string };
/** What a subject is used by. Decks and documents have no table yet; they will be added here when they do. */
export type SubjectWithUsage = SubjectRecord & { usage: { tasks: number } };
export type SubjectResult = { ok: true; subject: SubjectRecord } | { ok: false; error: string };
export type DeleteResult = { ok: true } | { ok: false; error: string };

const toRecord = (r: typeof subjects.$inferSelect): SubjectRecord => ({
  id: r.id,
  name: r.name,
  color: r.color,
  archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
  createdAt: r.createdAt.toISOString(),
});

const notFound = (): { ok: false; error: string } => ({ ok: false, error: SUBJECT_MESSAGES.notFound });

/** The database refused a second subject with the same name (two requests at once get past the check together). */
function isUniqueViolation(e: unknown): boolean {
  const code = (x: unknown) => (x && typeof x === "object" && "code" in x ? (x as { code?: unknown }).code : undefined);
  return code(e) === "23505" || code((e as { cause?: unknown } | null)?.cause) === "23505";
}
function isForeignKeyViolation(e: unknown): boolean {
  const code = (x: unknown) => (x && typeof x === "object" && "code" in x ? (x as { code?: unknown }).code : undefined);
  return code(e) === "23503" || code((e as { cause?: unknown } | null)?.cause) === "23503";
}

/** The person's subjects with how many tasks use each, in one query (no query per subject). */
export async function listSubjects(db: Db, userId: string): Promise<SubjectWithUsage[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select({
        subject: subjects,
        // Written out with an alias: Drizzle drops the table name from column references in a single-table select.
        tasks: sql<number>`(select count(*)::int from plan_tasks pt where pt.user_id = "subjects"."user_id" and pt.subject_id = "subjects"."id")`,
      })
      .from(subjects)
      .where(eq(subjects.userId, userId))
      .orderBy(asc(subjects.createdAt), asc(subjects.name));
    return rows.map((r) => ({ ...toRecord(r.subject), usage: { tasks: Number(r.tasks) } }));
  });
}

/** Rules are checked here, on the server, whatever the client did (empty, longer than 30, “Cá nhân”, same name in other case). */
export async function createSubject(db: Db, userId: string, name: string): Promise<SubjectResult> {
  try {
    return await withUser(db, userId, async (tx) => {
      const existing = await tx.select({ id: subjects.id, name: subjects.name }).from(subjects).where(eq(subjects.userId, userId));
      const check = checkSubjectName(name, existing);
      if (!check.ok) return check;
      const [row] = await tx.insert(subjects).values({ userId, name: check.name, color: nextSubjectColor(existing.length) }).returning();
      return { ok: true as const, subject: toRecord(row) };
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: SUBJECT_MESSAGES.duplicate };
    throw e;
  }
}

export async function renameSubject(db: Db, userId: string, id: string, name: string): Promise<SubjectResult> {
  if (!isUuid(id)) return notFound();
  try {
    return await withUser(db, userId, async (tx) => {
      const all = await tx.select({ id: subjects.id, name: subjects.name }).from(subjects).where(eq(subjects.userId, userId));
      if (!all.some((s) => s.id === id)) return notFound();
      const check = checkSubjectName(name, all, id);
      if (!check.ok) return check;
      const [row] = await tx.update(subjects).set({ name: check.name }).where(and(eq(subjects.id, id), eq(subjects.userId, userId))).returning();
      return row ? { ok: true as const, subject: toRecord(row) } : notFound();
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: SUBJECT_MESSAGES.duplicate };
    throw e;
  }
}

/** Only the colors of the palette are accepted. */
export async function setSubjectColor(db: Db, userId: string, id: string, color: string): Promise<SubjectResult> {
  if (!isUuid(id)) return notFound();
  if (!isPaletteColor(color)) return { ok: false, error: "Màu không hợp lệ." };
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.update(subjects).set({ color }).where(and(eq(subjects.id, id), eq(subjects.userId, userId))).returning();
    return row ? { ok: true as const, subject: toRecord(row) } : notFound();
  });
}

async function setArchived(db: Db, userId: string, id: string, archived: boolean): Promise<SubjectResult> {
  if (!isUuid(id)) return notFound();
  return withUser(db, userId, async (tx) => {
    // Archiving twice keeps the first time; nothing else is touched, the data stays where it is.
    const [row] = await tx
      .update(subjects)
      .set({ archivedAt: archived ? sql`coalesce(${subjects.archivedAt}, now())` : null })
      .where(and(eq(subjects.id, id), eq(subjects.userId, userId)))
      .returning();
    return row ? { ok: true as const, subject: toRecord(row) } : notFound();
  });
}
export const archiveSubject = (db: Db, userId: string, id: string) => setArchived(db, userId, id, true);
export const unarchiveSubject = (db: Db, userId: string, id: string) => setArchived(db, userId, id, false);

/** Refused while any task still uses the subject (the foreign key backs this up if two requests race). */
export async function deleteSubject(db: Db, userId: string, id: string): Promise<DeleteResult> {
  if (!isUuid(id)) return notFound();
  try {
    return await withUser(db, userId, async (tx) => {
      const [own] = await tx.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.id, id), eq(subjects.userId, userId)));
      if (!own) return notFound();
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(planTasks)
        .where(and(eq(planTasks.userId, userId), eq(planTasks.subjectId, id)));
      if (Number(n) > 0) return { ok: false as const, error: SUBJECT_MESSAGES.inUse };
      await tx.delete(subjects).where(and(eq(subjects.id, id), eq(subjects.userId, userId)));
      return { ok: true as const };
    });
  } catch (e) {
    if (isForeignKeyViolation(e)) return { ok: false, error: SUBJECT_MESSAGES.inUse };
    throw e;
  }
}
