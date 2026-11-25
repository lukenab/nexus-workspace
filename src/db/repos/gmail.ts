import { and, desc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { NOTE_CATEGORIES, INBOX_ID } from "@/config/notes";
import { gmailConnections, gmailItems, noteCategories, notes } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";
import { emailToNote, formatReceived } from "@/lib/gmail/note";
import type { EmailMeta } from "@/lib/gmail/google";
import type { NoteBlock } from "@/types/nexus";

export type ConnectionRecord = {
  googleEmail: string;
  /** Encrypted. Only the sync and disconnect code ever decrypts it; it must not be put in a response. */
  refreshTokenEnc: string;
  scope: string;
  status: "active" | "reauth";
  lastAttemptAt: Date | null;
  lastSyncAt: Date | null;
};

export type PendingEmail = { id: string; messageId: string; from: string; subject: string; snippet: string; receivedAt: Date };
export type SavedNote = { id: string; title: string; blocks: NoteBlock[] };

const toConnection = (r: typeof gmailConnections.$inferSelect): ConnectionRecord => ({
  googleEmail: r.googleEmail,
  refreshTokenEnc: r.refreshTokenEnc,
  scope: r.scope,
  status: r.status === "reauth" ? "reauth" : "active",
  lastAttemptAt: r.lastAttemptAt,
  lastSyncAt: r.lastSyncAt,
});

export async function getConnection(db: Db, userId: string): Promise<ConnectionRecord | null> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(gmailConnections).where(eq(gmailConnections.userId, userId));
    return row ? toConnection(row) : null;
  });
}

/** Creates or replaces the connection (a new connection is active and may sync at once). */
export async function saveConnection(db: Db, userId: string, input: { googleEmail: string; refreshTokenEnc: string; scope: string }): Promise<void> {
  const values = { userId, googleEmail: input.googleEmail, refreshTokenEnc: input.refreshTokenEnc, scope: input.scope, status: "active", lastAttemptAt: null };
  await withUser(db, userId, (tx) => tx.insert(gmailConnections).values(values).onConflictDoUpdate({ target: gmailConnections.userId, set: values }));
}

/**
 * Starts a sync only if the last one began at least `minGapMs` ago: one atomic UPDATE, so two requests at once cannot
 * both pass. false = too soon (answer 429) or not connected.
 */
export async function claimSyncAttempt(db: Db, userId: string, now: Date, minGapMs: number): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .update(gmailConnections)
      .set({ lastAttemptAt: now })
      .where(
        and(
          eq(gmailConnections.userId, userId),
          or(isNull(gmailConnections.lastAttemptAt), lte(gmailConnections.lastAttemptAt, new Date(now.getTime() - minGapMs))),
        ),
      )
      .returning({ userId: gmailConnections.userId });
    return rows.length > 0;
  });
}

export async function markReauth(db: Db, userId: string): Promise<void> {
  await withUser(db, userId, (tx) => tx.update(gmailConnections).set({ status: "reauth" }).where(eq(gmailConnections.userId, userId)));
}

export async function markSynced(db: Db, userId: string, at: Date): Promise<void> {
  await withUser(db, userId, (tx) => tx.update(gmailConnections).set({ lastSyncAt: at }).where(eq(gmailConnections.userId, userId)));
}

/**
 * Adds the fetched emails that are new. An email already known (pending, saved or skipped) is left alone, so a saved or
 * skipped one never comes back. Returns how many were added.
 */
export async function insertEmails(db: Db, userId: string, emails: EmailMeta[]): Promise<number> {
  if (!emails.length) return 0;
  return withUser(db, userId, async (tx) => {
    const added = await tx
      .insert(gmailItems)
      .values(
        emails.map((e) => ({
          userId,
          gmailMessageId: e.messageId,
          threadId: e.threadId,
          fromName: e.fromName,
          subject: e.subject,
          snippet: e.snippet,
          receivedAt: e.receivedAt,
        })),
      )
      .onConflictDoNothing({ target: [gmailItems.userId, gmailItems.gmailMessageId] })
      .returning({ id: gmailItems.id });
    return added.length;
  });
}

export async function listPending(db: Db, userId: string): Promise<PendingEmail[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(gmailItems)
      .where(and(eq(gmailItems.userId, userId), eq(gmailItems.status, "pending")))
      .orderBy(desc(gmailItems.receivedAt));
    return rows.map((r) => ({ id: r.id, messageId: r.gmailMessageId, from: r.fromName, subject: r.subject, snippet: r.snippet, receivedAt: r.receivedAt }));
  });
}

/** The person's "Hộp thư" category, created if it does not exist yet. */
async function inboxCategoryId(tx: Tx, userId: string): Promise<string> {
  const inbox = NOTE_CATEGORIES.find((c) => c.id === INBOX_ID)!;
  const [found] = await tx.select({ id: noteCategories.id }).from(noteCategories).where(and(eq(noteCategories.userId, userId), eq(noteCategories.name, inbox.name)));
  if (found) return found.id;
  const [created] = await tx
    .insert(noteCategories)
    .values({ userId, name: inbox.name, color: inbox.color, position: 0 })
    .onConflictDoNothing()
    .returning({ id: noteCategories.id });
  if (created) return created.id;
  const [again] = await tx.select({ id: noteCategories.id }).from(noteCategories).where(and(eq(noteCategories.userId, userId), eq(noteCategories.name, inbox.name)));
  return again.id;
}

/** Saves one pending email inside an open transaction: makes the note, marks the email saved. null when it is not a pending email of this person. */
async function saveOne(tx: Tx, userId: string, id: string, now: Date): Promise<SavedNote | null> {
  const [item] = await tx
    .select()
    .from(gmailItems)
    .where(and(eq(gmailItems.id, id), eq(gmailItems.userId, userId), eq(gmailItems.status, "pending")))
    .for("update");
  if (!item) return null;
  const content = emailToNote({ from: item.fromName, subject: item.subject, snippet: item.snippet }, formatReceived(item.receivedAt, now));
  const [note] = await tx
    .insert(notes)
    .values({ userId, categoryId: await inboxCategoryId(tx, userId), title: content.title, blocks: content.blocks, source: "gmail" })
    .returning({ id: notes.id });
  await tx.update(gmailItems).set({ status: "saved", noteId: note.id }).where(and(eq(gmailItems.id, id), eq(gmailItems.userId, userId)));
  return { id: note.id, title: content.title, blocks: content.blocks };
}

/** One transaction: the note is made and the email marked saved together, or neither. null = no such pending email for this person (404). */
export async function saveEmail(db: Db, userId: string, id: string, now: Date): Promise<SavedNote | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, (tx) => saveOne(tx, userId, id, now));
}

export async function skipEmail(db: Db, userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .update(gmailItems)
      .set({ status: "skipped" })
      .where(and(eq(gmailItems.id, id), eq(gmailItems.userId, userId), eq(gmailItems.status, "pending")))
      .returning({ id: gmailItems.id });
    return rows.length > 0;
  });
}

export async function saveAllPending(db: Db, userId: string, now: Date): Promise<number> {
  return withUser(db, userId, async (tx) => {
    const pending = await tx.select({ id: gmailItems.id }).from(gmailItems).where(and(eq(gmailItems.userId, userId), eq(gmailItems.status, "pending")));
    let saved = 0;
    for (const { id } of pending) if (await saveOne(tx, userId, id, now)) saved++;
    return saved;
  });
}

export async function skipAllPending(db: Db, userId: string): Promise<number> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .update(gmailItems)
      .set({ status: "skipped" })
      .where(and(eq(gmailItems.userId, userId), eq(gmailItems.status, "pending")))
      .returning({ id: gmailItems.id });
    return rows.length;
  });
}

/** Removes the connection and the emails still waiting. Saved and skipped emails stay (so they do not return after reconnecting), and so do all notes. */
export async function deleteConnection(db: Db, userId: string): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    await tx.delete(gmailItems).where(and(eq(gmailItems.userId, userId), eq(gmailItems.status, "pending")));
    const gone = await tx.delete(gmailConnections).where(eq(gmailConnections.userId, userId)).returning({ userId: gmailConnections.userId });
    return gone.length > 0;
  });
}

/** Counts rows by status (used by tests and diagnostics; never returns content). */
export async function countItems(db: Db, userId: string): Promise<{ pending: number; saved: number; skipped: number }> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select({ status: gmailItems.status, n: sql<number>`count(*)::int` })
      .from(gmailItems)
      .where(eq(gmailItems.userId, userId))
      .groupBy(gmailItems.status);
    const by = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
    return { pending: by.pending ?? 0, saved: by.saved ?? 0, skipped: by.skipped ?? 0 };
  });
}
