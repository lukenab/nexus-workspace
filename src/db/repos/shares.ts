import { and, asc, desc, eq, sql } from "drizzle-orm";
import { ConflictError, InvalidError, NotFoundError } from "@/db/errors";
import { MAX_DECKS, MAX_ITEMS_PER_DECK } from "@/db/repos/learn";
import { welcomeDay } from "@/db/repos/sample";
import { deckItems, decks, notes, shares } from "@/db/schema";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";
import { checkItem, FULL_LIMITS, type DraftItem } from "@/lib/deck-items";
import { noteFields } from "@/lib/api/note-schemas";
import type { NoteBlock } from "@/types/nexus";

/**
 * The owner of the project sends a deck or a note to another person; the person adds a copy to their own data or turns it down (see the
 * `shares` table in db/schema.ts). Nothing of the sender's own rows is opened to anybody: the copy is made at the moment of sending, and again
 * when it is accepted, each time in the data of the person who is acting. Sending is for the owner only (the route checks it); answering
 * is for the person it was sent to.
 */
export type ShareKind = "deck" | "note";
export type Recipient = { id: string; email: string; name: string };
export type IncomingShare = { id: string; kind: ShareKind; title: string; senderName: string; itemCount: number; createdAt: string };
export type OutgoingShare = { id: string; kind: ShareKind; title: string; recipientName: string; itemCount: number; status: "pending" | "accepted" | "declined"; createdAt: string };

const iso = (d: Date) => d.toISOString();
const kindOf = (k: string): ShareKind => (k === "note" ? "note" : "deck");
const statusOf = (s: string): OutgoingShare["status"] => (s === "accepted" ? "accepted" : s === "declined" ? "declined" : "pending");
const toOutgoing = (r: typeof shares.$inferSelect): OutgoingShare => ({ id: r.id, kind: kindOf(r.kind), title: r.title, recipientName: r.recipientName, itemCount: r.itemCount, status: statusOf(r.status), createdAt: iso(r.createdAt) });

/** Everybody who has signed in except the caller, by name (through nexus_share_recipients, drizzle/0038). Call it only after `requireOwner()`. */
export async function listRecipients(db: Db, userId: string): Promise<Recipient[]> {
  const rows = (await db.execute(sql`select id, email, name from nexus_share_recipients()`)).rows as Recipient[];
  return rows.filter((r) => r.id !== userId).map((r) => ({ id: r.id, email: r.email, name: r.name }));
}

/**
 * Sends a copy of one of the caller's own decks or notes (not deleted) to `recipientId`. `senderName` is what the recipient will read as
 * the sender. NotFoundError for a recipient or a source that does not exist, InvalidError for oneself, an empty deck or a payload that is too big.
 */
export async function createShare(db: Db, senderId: string, input: { recipientId: string; kind: ShareKind; sourceId: string }, senderName: string): Promise<OutgoingShare> {
  if (!isUuid(input.recipientId) || !isUuid(input.sourceId)) throw new NotFoundError("id");
  if (input.recipientId === senderId) throw new InvalidError("recipientId", "Không thể gửi cho chính bạn.");
  const recipient = (await listRecipients(db, senderId)).find((r) => r.id === input.recipientId);
  if (!recipient) throw new NotFoundError("recipient");
  return withUser(db, senderId, async (tx) => {
    let title: string;
    let itemCount = 0;
    let payload: Record<string, unknown>;
    if (input.kind === "deck") {
      const [deck] = await tx.select().from(decks).where(and(eq(decks.id, input.sourceId), eq(decks.userId, senderId), sql`${decks.deletedAt} is null`));
      if (!deck) throw new NotFoundError("deck");
      const items = await tx.select().from(deckItems).where(and(eq(deckItems.userId, senderId), eq(deckItems.deckId, deck.id))).orderBy(asc(deckItems.position), asc(deckItems.id));
      if (items.length === 0) throw new InvalidError("sourceId", "Bộ thẻ chưa có mục nào để gửi.");
      title = deck.title;
      itemCount = items.length;
      payload = {
        kind: deck.kind === "quiz" ? "quiz" : "cards",
        items: items.map((i) => ({ q: i.question, a: i.answer, ...(i.options ? { opts: i.options } : {}), ...(i.answerIndex !== null ? { ans: i.answerIndex } : {}), ...(i.answerIndexes && i.answerIndexes.length >= 2 ? { multi: i.answerIndexes } : {}), ...(i.explanation ? { ex: i.explanation } : {}) })),
      };
    } else {
      const [note] = await tx.select().from(notes).where(and(eq(notes.id, input.sourceId), eq(notes.userId, senderId), sql`${notes.deletedAt} is null`));
      if (!note) throw new NotFoundError("note");
      title = note.title;
      payload = { blocks: note.blocks };
    }
    if (JSON.stringify(payload).length > 1_500_000) throw new InvalidError("sourceId", "Nội dung quá lớn để gửi.");
    const [row] = await tx
      .insert(shares)
      .values({ senderId, recipientId: recipient.id, senderName, recipientName: recipient.name || recipient.email, kind: input.kind, title, itemCount, payload })
      .returning();
    return toOutgoing(row);
  });
}

/** What was sent to the caller and is still waiting for an answer, newest first. */
export async function listIncoming(db: Db, userId: string): Promise<IncomingShare[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(shares).where(and(eq(shares.recipientId, userId), eq(shares.status, "pending"))).orderBy(desc(shares.createdAt), desc(shares.id)).limit(50);
    return rows.map((r) => ({ id: r.id, kind: kindOf(r.kind), title: r.title, senderName: r.senderName, itemCount: r.itemCount, createdAt: iso(r.createdAt) }));
  });
}

/** What the caller sent, newest first, with what became of it. */
export async function listOutgoing(db: Db, userId: string, limit = 30): Promise<OutgoingShare[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(shares).where(eq(shares.senderId, userId)).orderBy(desc(shares.createdAt), desc(shares.id)).limit(Math.min(Math.max(1, limit), 100));
    return rows.map(toOutgoing);
  });
}

/**
 * The recipient adds a copy to their own data: a deck becomes a deck of theirs with no subject, every card due today (nothing of the
 * sender's schedule comes along), a note becomes a note in Hộp thư. The share is claimed and answered in the same transaction, so it can be accepted
 * once. Returns what was made, or null when there is no such share waiting for the caller (not theirs, answered already).
 */
export async function acceptShare(db: Db, userId: string, id: string, now: Date = new Date()): Promise<{ kind: ShareKind; id: string } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [share] = await tx.select().from(shares).where(and(eq(shares.id, id), eq(shares.recipientId, userId), eq(shares.status, "pending"))).for("update");
    if (!share) return null;
    const payload = (share.payload ?? {}) as Record<string, unknown>;
    let made: { kind: ShareKind; id: string };
    if (share.kind === "deck") {
      const kind = payload.kind === "quiz" ? "quiz" : "cards";
      const raw = Array.isArray(payload.items) ? payload.items : [];
      const items = raw.map((i) => checkItem(kind, i, FULL_LIMITS, { multiline: true })).filter((i): i is DraftItem => i !== null).slice(0, MAX_ITEMS_PER_DECK);
      if (items.length === 0) throw new InvalidError("id", "Không đọc được nội dung được gửi.");
      const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(decks).where(eq(decks.userId, userId));
      if (Number(count) >= MAX_DECKS) throw new ConflictError("Bạn đã có quá nhiều bộ thẻ.");
      const [deck] = await tx.insert(decks).values({ userId, subjectId: null, title: share.title.slice(0, 300), kind }).returning({ id: decks.id });
      const today = welcomeDay(now);
      await tx.insert(deckItems).values(
        items.map((i, position) => ({ userId, deckId: deck.id, position, question: i.q, answer: i.a, options: i.opts ?? null, answerIndex: i.ans ?? null, answerIndexes: i.multi ?? null, explanation: i.ex ?? null, ease: 2.5, intervalDays: 0, dueDate: today })),
      );
      made = { kind: "deck", id: deck.id };
    } else {
      const parsed = noteFields.blocks.safeParse(payload.blocks ?? []);
      if (!parsed.success) throw new InvalidError("id", "Không đọc được nội dung được gửi.");
      const [note] = await tx.insert(notes).values({ userId, categoryId: null, title: share.title.slice(0, 300), blocks: parsed.data as NoteBlock[] }).returning({ id: notes.id });
      made = { kind: "note", id: note.id };
    }
    await tx.update(shares).set({ status: "accepted", respondedAt: now, payload: null }).where(eq(shares.id, share.id));
    return made;
  });
}

/** The recipient turns a share down; what was in it is forgotten. false when there is no such share waiting for the caller. */
export async function declineShare(db: Db, userId: string, id: string, now: Date = new Date()): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    const res = await tx
      .update(shares)
      .set({ status: "declined", respondedAt: now, payload: null })
      .where(and(eq(shares.id, id), eq(shares.recipientId, userId), eq(shares.status, "pending")))
      .returning({ id: shares.id });
    return res.length > 0;
  });
}
