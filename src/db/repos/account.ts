import { asc, eq, sql } from "drizzle-orm";
import { deckItems, decks, documents, feedback, focusSessions, focusTally, gmailConnections, gmailItems, habitLogs, habits, itemImages, noteCategories, notes, planSubtasks, planTasks, reviewTally, shareBlocks, streakState, subjects, taskFiles, taskNoteLinks, users, userSettings } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";

/** Bumped when the shape of the export changes, so a file can be recognised later. */
export const EXPORT_VERSION = 1;

/**
 * Everything the person has in Nexus, as plain data for "Xuất dữ liệu". Only their own rows can be read (row level security),
 * and what is not theirs to take away is left out: the encrypted Gmail token, and where a file is kept in the bucket (the
 * document list says what each file is; the files themselves are opened from Học tập).
 */
export async function exportAccount(db: Db, userId: string) {
  return withUser(db, userId, async (tx) => {
    const [user] = await tx.select({ email: users.email, name: users.name, createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
    const [settings] = await tx.select().from(userSettings);
    const connection = (await tx.select().from(gmailConnections))[0];
    return {
      app: "nexus",
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      account: user ?? null,
      settings: settings ? { settings: settings.settings, quote: settings.quote, tz: settings.tz } : null,
      subjects: await tx.select().from(subjects).orderBy(asc(subjects.createdAt)),
      tasks: await tx.select().from(planTasks).orderBy(asc(planTasks.createdAt)),
      subtasks: await tx.select().from(planSubtasks),
      noteCategories: await tx.select().from(noteCategories),
      notes: await tx.select().from(notes).orderBy(asc(notes.createdAt)),
      taskNoteLinks: await tx.select().from(taskNoteLinks),
      habits: await tx.select().from(habits).orderBy(asc(habits.createdAt)),
      habitLogs: await tx.select().from(habitLogs),
      streak: (await tx.select().from(streakState))[0] ?? null,
      decks: await tx.select().from(decks).orderBy(asc(decks.createdAt)),
      deckItems: await tx.select().from(deckItems),
      documents: (await tx.select().from(documents).orderBy(asc(documents.createdAt))).map((doc) => ({ ...doc, storageKey: undefined })),
      itemImages: (await tx.select().from(itemImages).where(eq(itemImages.status, "ready")).orderBy(asc(itemImages.createdAt))).map((img) => ({ ...img, storageKey: undefined })),
      reviewTally: await tx.select().from(reviewTally),
      focusTally: await tx.select().from(focusTally),
      focusSessions: await tx.select().from(focusSessions),
      shareBlocks: await tx.select({ blockedName: shareBlocks.blockedName, createdAt: shareBlocks.createdAt }).from(shareBlocks),
      taskFiles: await tx.select({ id: taskFiles.id, taskId: taskFiles.taskId, noteId: taskFiles.noteId, name: taskFiles.name, ext: taskFiles.ext, sizeBytes: taskFiles.sizeBytes, createdAt: taskFiles.createdAt }).from(taskFiles).where(eq(taskFiles.status, "ready")).orderBy(asc(taskFiles.createdAt)),
      feedback: await tx.select({ message: feedback.message, page: feedback.page, createdAt: feedback.createdAt }).from(feedback).orderBy(asc(feedback.createdAt)),
      gmail: connection
        ? {
            connection: { googleEmail: connection.googleEmail, status: connection.status, lastSyncAt: connection.lastSyncAt, createdAt: connection.createdAt },
            items: await tx.select().from(gmailItems),
          }
        : null,
    };
  });
}

/**
 * Deletes the person and, through ON DELETE cascade, everything of theirs (drizzle/0021). Returns the keys of the files they had
 * in the bucket, so the caller can remove those too; the rows are gone for good when this returns.
 */
export async function deleteAccount(db: Db, userId: string): Promise<{ removed: boolean; fileKeys: string[] }> {
  return withUser(db, userId, async (tx) => {
    const files = await tx.select({ key: documents.storageKey }).from(documents);
    const attached = await tx.select({ key: taskFiles.storageKey }).from(taskFiles);
    const pictures = await tx.select({ key: itemImages.storageKey }).from(itemImages);
    const res = await tx.execute(sql`select nexus_delete_user(${userId}::uuid) as removed`);
    const removed = (res.rows[0] as { removed: boolean } | undefined)?.removed === true;
    return { removed, fileKeys: [...files, ...attached, ...pictures].map((f) => f.key).filter((k): k is string => typeof k === "string" && k !== "") };
  });
}
