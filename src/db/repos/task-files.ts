import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { InvalidError, NotFoundError } from "@/db/errors";
import { planTasks, taskFiles } from "@/db/schema";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";
import { TASK_FILES_MAX } from "@/config/task-files";

/** A file that is still being sent counts toward the limit for 15 minutes, so an upload that was abandoned does not block the task. */
const PENDING_MINUTES = 15;

export type TaskFileRecord = { id: string; taskId: string; name: string; ext: string; sizeBytes: number; status: "uploading" | "ready"; createdAt: Date };

const pick = { id: taskFiles.id, taskId: taskFiles.taskId, name: taskFiles.name, ext: taskFiles.ext, sizeBytes: taskFiles.sizeBytes, status: taskFiles.status, createdAt: taskFiles.createdAt };
const toRecord = (r: { id: string; taskId: string; name: string; ext: string; sizeBytes: number; status: string; createdAt: Date }): TaskFileRecord => ({ ...r, status: r.status === "ready" ? "ready" : "uploading" });

/** The files of the person that are ready, oldest first; of one task when `taskId` is given. */
export async function listTaskFiles(db: Db, userId: string, taskId?: string): Promise<TaskFileRecord[]> {
  if (taskId !== undefined && !isUuid(taskId)) return [];
  return withUser(db, userId, async (tx) => {
    const where = and(eq(taskFiles.userId, userId), eq(taskFiles.status, "ready"), taskId ? eq(taskFiles.taskId, taskId) : undefined);
    return (await tx.select(pick).from(taskFiles).where(where).orderBy(asc(taskFiles.createdAt), asc(taskFiles.id))).map(toRecord);
  });
}

/** Makes the row of a file that is about to be sent (status "uploading"). The task must be the person's and not full. */
export async function createTaskFile(db: Db, userId: string, input: { id: string; taskId: string; name: string; ext: string; sizeBytes: number; storageKey: string }): Promise<TaskFileRecord> {
  if (!isUuid(input.id) || !isUuid(input.taskId)) throw new NotFoundError("task");
  return withUser(db, userId, async (tx) => {
    const [task] = await tx.select({ id: planTasks.id }).from(planTasks).where(and(eq(planTasks.id, input.taskId), eq(planTasks.userId, userId)));
    if (!task) throw new NotFoundError("task");
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(taskFiles)
      .where(and(eq(taskFiles.userId, userId), eq(taskFiles.taskId, input.taskId), sql`(${taskFiles.status} = 'ready' or ${taskFiles.createdAt} > now() - make_interval(mins => ${PENDING_MINUTES}))`));
    if (n >= TASK_FILES_MAX) throw new InvalidError("taskId", `Mỗi việc chỉ đính kèm được tối đa ${TASK_FILES_MAX} tệp.`);
    const [row] = await tx.insert(taskFiles).values({ ...input, userId }).returning(pick);
    return toRecord(row);
  });
}

/** The key, name and state of one of the person's files (null when it is not theirs). */
export async function getTaskFileKey(db: Db, userId: string, id: string): Promise<{ key: string; name: string; status: string } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select({ key: taskFiles.storageKey, name: taskFiles.name, status: taskFiles.status }).from(taskFiles).where(and(eq(taskFiles.id, id), eq(taskFiles.userId, userId)));
    return row ?? null;
  });
}

/** The file is in storage: it is ready, with its real size. null when it is not the person's. */
export async function markTaskFileReady(db: Db, userId: string, id: string, sizeBytes: number): Promise<TaskFileRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.update(taskFiles).set({ status: "ready", sizeBytes }).where(and(eq(taskFiles.id, id), eq(taskFiles.userId, userId))).returning(pick);
    return row ? toRecord(row) : null;
  });
}

/** Removes the row; returns its storage key (so the caller can remove the file), or null when it is not the person's. */
export async function deleteTaskFile(db: Db, userId: string, id: string): Promise<{ key: string } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.delete(taskFiles).where(and(eq(taskFiles.id, id), eq(taskFiles.userId, userId))).returning({ key: taskFiles.storageKey });
    return row ?? null;
  });
}

/** The storage keys of every file of the tasks given (all of them, whatever the state): asked before a task is deleted, because its rows go with it. */
export async function taskFileKeys(db: Db, userId: string, taskIds: string[]): Promise<string[]> {
  const ids = taskIds.filter(isUuid);
  if (ids.length === 0) return [];
  return withUser(db, userId, async (tx) => (await tx.select({ key: taskFiles.storageKey }).from(taskFiles).where(and(eq(taskFiles.userId, userId), inArray(taskFiles.taskId, ids)))).map((r) => r.key));
}

/** The keys of the files of tasks that the daily purge is about to wipe (deleted from Lưu trữ more than 24 hours ago), for everybody. */
export async function purgedFileKeys(db: Db, olderThanHours = 24): Promise<string[]> {
  const res = await db.execute(sql`select file_key from nexus_purged_file_keys(make_interval(hours => ${Math.max(1, Math.floor(olderThanHours))}))`);
  return (res.rows as { file_key: string }[]).map((r) => r.file_key);
}
