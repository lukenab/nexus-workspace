import { and, asc, desc, eq, getTableColumns, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { ConflictError, InvalidError, LimitError, NotFoundError } from "@/db/errors";
import { MAX_DECKS, MAX_ITEMS_PER_DECK } from "@/db/repos/learn";
import { welcomeDay } from "@/db/repos/sample";
import { deckItems, decks, itemImages, noteCategories, notes, shareBlocks, shares } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";
import { checkItem, FULL_LIMITS, type DraftItem } from "@/lib/deck-items";
import { noteFields } from "@/lib/api/note-schemas";
import type { NoteBlock } from "@/types/nexus";

/**
 * A person sends a deck or a note to another person; the person adds a copy to their own data or turns it down (see the `shares` table in db/schema.ts).
 * Nothing of the sender's own rows is opened to anybody: the copy is made at the moment of sending, and again when it is accepted, each time in the data of
 * the person who is acting. Answering is for the person it was sent to. Everybody may send, to people they know the e-mail address of (`findRecipientByEmail`)
 * or sent to before (`listContacts`); only the owner of the project sees everybody who signed in (`listRecipients`) and is not held to the limits below. A person
 * who does not want to receive from somebody blocks them (`blockSender`): from then on that sender cannot find them, as if the account did not exist.
 */
export type ShareKind = "deck" | "note";
export type Recipient = { id: string; email: string; name: string };
export type IncomingShare = { id: string; kind: ShareKind; title: string; /** Who sent it, for "Chặn người gửi" (the id is only ever sent back to block them). */ senderId: string; senderName: string; itemCount: number; createdAt: string };
export type OutgoingShare = { id: string; /** The recipient, and the deck or note it was made from at the sender (null for a share made before this was kept): what tells which shares are of one document and which person got it. */ recipientId: string; sourceId: string | null; kind: ShareKind; /** For a deck: flashcards or multiple choice (null for a note, or a share made before this was kept). */ deckKind: "cards" | "quiz" | null; title: string; recipientName: string; itemCount: number; status: "pending" | "accepted" | "declined" | "revoked"; createdAt: string; /** When it was answered or taken back (null while it waits). */ respondedAt: string | null };

/** A picture of a question copied to the recipient's own folder of the bucket (by the route, before the share is accepted), by the key it had in the sender's. */
export type CopiedImage = { id: string; key: string; mime: string; sizeBytes: number };

const iso = (d: Date) => d.toISOString();
const kindOf = (k: string): ShareKind => (k === "note" ? "note" : "deck");
const statusOf = (s: string): OutgoingShare["status"] => (s === "accepted" ? "accepted" : s === "declined" ? "declined" : s === "revoked" ? "revoked" : "pending");
const toOutgoing = (r: Omit<typeof shares.$inferSelect, "payload">): OutgoingShare => ({ id: r.id, recipientId: r.recipientId, sourceId: r.sourceId, kind: kindOf(r.kind), deckKind: r.deckKind === "quiz" ? "quiz" : r.deckKind === "cards" ? "cards" : null, title: r.title, recipientName: r.recipientName, itemCount: r.itemCount, status: statusOf(r.status), createdAt: iso(r.createdAt), respondedAt: r.respondedAt ? iso(r.respondedAt) : null });
const { payload: _payload, ...SHARE_LIST_COLUMNS } = getTableColumns(shares);
void _payload;

/**
 * What one person may send: how many copies in an hour (a batch of twenty people and ten notes is two hundred), and how many may wait, unanswered, for one person (so nobody's bell is
 * filled). The owner of the project is not held to either (`limited: false`).
 */
export const SHARE_LIMITS = { copiesPerHour: 60, waitingPerPerson: 20 } as const;
const HOUR_SEC = 3600;

const toRecipient = (r: { id: string; email: string; name: string }): Recipient => ({ id: r.id, email: r.email, name: r.name });

/** Everybody who has signed in except the caller and the people who blocked the caller, by name (through nexus_share_recipients, drizzle/0038 and 0055). Call it only after `requireOwner()`. */
export async function listRecipients(db: Db, userId: string): Promise<Recipient[]> {
  const rows = await withUser(db, userId, async (tx) => (await tx.execute(sql`select id, email, name from nexus_share_recipients()`)).rows as Recipient[]);
  return rows.filter((r) => r.id !== userId).map(toRecipient);
}

/** Of the people asked for by id and/or by exact address, the ones the caller can send to: not themselves, not anybody who blocked them (through nexus_share_people, drizzle/0055). */
async function findPeople(db: Db, userId: string, ids: string[], mail?: string): Promise<Recipient[]> {
  const valid = [...new Set(ids.filter(isUuid))];
  if (valid.length === 0 && !mail) return [];
  const list = valid.length ? sql`ARRAY[${sql.join(valid.map((v) => sql`${v}::uuid`), sql`, `)}]::uuid[]` : sql`ARRAY[]::uuid[]`;
  const rows = await withUser(db, userId, async (tx) => (await tx.execute(sql`select id, email, name from nexus_share_people(${list}, ${mail ?? null}::text)`)).rows as Recipient[]);
  return rows.map(toRecipient);
}

/** The person with exactly this e-mail address, if they have an account and have not blocked the caller; null otherwise (the same answer for both, and for oneself). */
export async function findRecipientByEmail(db: Db, userId: string, email: string): Promise<Recipient | null> {
  const mail = email.trim().toLowerCase();
  if (!mail || mail.length > 320) return null;
  return (await findPeople(db, userId, [], mail))[0] ?? null;
}

/** The most people "Đã gửi gần đây" offers. */
const MAX_CONTACTS = 30;

/**
 * The people the caller sent something to before, the latest first (what a person who cannot see everybody picks from, so a class is not typed in again each time), left out when the caller
 * blocked them or they blocked the caller. Only people the caller already knew the address of: whoever sent something to the caller is not listed.
 */
export async function listContacts(db: Db, userId: string): Promise<Recipient[]> {
  const recent = await withUser(db, userId, async (tx) => {
    const sent = await tx
      .select({ id: shares.recipientId, at: sql<Date>`max(${shares.createdAt})` })
      .from(shares)
      .where(eq(shares.senderId, userId))
      .groupBy(shares.recipientId)
      .orderBy(desc(sql`max(${shares.createdAt})`))
      .limit(MAX_CONTACTS);
    const blocked = new Set((await tx.select({ id: shareBlocks.blockedId }).from(shareBlocks).where(eq(shareBlocks.userId, userId))).map((b) => b.id));
    return sent.map((r) => r.id).filter((id) => !blocked.has(id));
  });
  const known = new Map((await findPeople(db, userId, recent)).map((p) => [p.id, p] as const));
  return recent.flatMap((id) => known.get(id) ?? []);
}

/** The most copies the caller may still send now, and how many are waiting for each of `recipientIds` already; throws LimitError when `copies` do not fit in the hour. */
async function checkAllowance(tx: Tx, senderId: string, copies: number): Promise<void> {
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(shares).where(and(eq(shares.senderId, senderId), sql`${shares.createdAt} > now() - interval '1 hour'`));
  if (Number(n) + copies > SHARE_LIMITS.copiesPerHour) throw new LimitError(`Bạn đã gửi khá nhiều trong một giờ qua (tối đa ${SHARE_LIMITS.copiesPerHour} lượt). Hãy thử lại sau.`, HOUR_SEC);
}

/** For each of `recipientIds`, how many things from the caller wait for an answer. */
async function waitingFor(tx: Tx, senderId: string, recipientIds: string[]): Promise<Map<string, number>> {
  if (recipientIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: shares.recipientId, n: sql<number>`count(*)::int` })
    .from(shares)
    .where(and(eq(shares.senderId, senderId), eq(shares.status, "pending"), inArray(shares.recipientId, recipientIds)))
    .groupBy(shares.recipientId);
  return new Map(rows.map((r) => [r.id, Number(r.n)] as const));
}

/** What is copied of a deck or a note at the moment of sending (see `loadSource`). */
type Source = { title: string; itemCount: number; deckKind: "cards" | "quiz" | null; payload: Record<string, unknown> };

/**
 * Reads one of the caller's own decks or notes (not deleted) and makes the copy that goes into a share, inside the caller's transaction.
 * NotFoundError for a source that does not exist, InvalidError for an empty deck or a payload that is too big.
 */
async function loadSource(tx: Tx, senderId: string, kind: ShareKind, sourceId: string): Promise<Source> {
  let title: string;
  let itemCount = 0;
  let deckKind: "cards" | "quiz" | null = null;
  let payload: Record<string, unknown>;
  if (kind === "deck") {
    const [deck] = await tx.select().from(decks).where(and(eq(decks.id, sourceId), eq(decks.userId, senderId), sql`${decks.deletedAt} is null`));
    if (!deck) throw new NotFoundError("deck");
    const items = await tx.select().from(deckItems).where(and(eq(deckItems.userId, senderId), eq(deckItems.deckId, deck.id))).orderBy(asc(deckItems.position), asc(deckItems.id));
    if (items.length === 0) throw new InvalidError("sourceId", "Bộ thẻ chưa có mục nào để gửi.");
    title = deck.title;
    itemCount = items.length;
    deckKind = deck.kind === "quiz" ? "quiz" : "cards";
    // the pictures: the sender's own storage keys go into the copy (the recipient copies the files when they accept)
    const imageIds = [...new Set(items.map((i) => i.imageId).filter((x): x is string => !!x))];
    const keyOf = new Map(
      imageIds.length ? (await tx.select({ id: itemImages.id, key: itemImages.storageKey }).from(itemImages).where(and(eq(itemImages.userId, senderId), eq(itemImages.status, "ready"), inArray(itemImages.id, imageIds)))).map((r) => [r.id, r.key] as const) : [],
    );
    payload = {
      kind: deck.kind === "quiz" ? "quiz" : "cards",
      items: items.map((i) => ({ ...(i.imageId && keyOf.has(i.imageId) ? { img: keyOf.get(i.imageId) } : {}), q: i.question, a: i.answer, ...(i.options ? { opts: i.options } : {}), ...(i.answerIndex !== null ? { ans: i.answerIndex } : {}), ...(i.answerIndexes && i.answerIndexes.length >= 2 ? { multi: i.answerIndexes } : {}), ...(i.explanation ? { ex: i.explanation } : {}) })),
    };
  } else {
    const [note] = await tx.select().from(notes).where(and(eq(notes.id, sourceId), eq(notes.userId, senderId), sql`${notes.deletedAt} is null`));
    if (!note) throw new NotFoundError("note");
    title = note.title;
    payload = { blocks: note.blocks };
  }
  if (JSON.stringify(payload).length > 1_500_000) throw new InvalidError("sourceId", "Nội dung quá lớn để gửi.");
  return { title, itemCount, deckKind, payload };
}

/**
 * Sends a copy of one of the caller's own decks or notes (not deleted) to `recipientId`. `senderName` is what the recipient will read as
 * the sender. NotFoundError for a recipient (one who does not exist, or who blocked the caller) or a source that does not exist, InvalidError for oneself, an empty deck or a payload that is too big,
 * LimitError when `limited` and the caller sent too much in the last hour or too much waits for this person (the owner of the project passes `limited: false`).
 */
export async function createShare(db: Db, senderId: string, input: { recipientId: string; kind: ShareKind; sourceId: string }, senderName: string, limited = true): Promise<OutgoingShare> {
  if (!isUuid(input.recipientId) || !isUuid(input.sourceId)) throw new NotFoundError("id");
  if (input.recipientId === senderId) throw new InvalidError("recipientId", "Không thể gửi cho chính bạn.");
  const [recipient] = await findPeople(db, senderId, [input.recipientId]);
  if (!recipient) throw new NotFoundError("recipient");
  return withUser(db, senderId, async (tx) => {
    const source = await loadSource(tx, senderId, input.kind, input.sourceId);
    if (limited) {
      await checkAllowance(tx, senderId, 1);
      if ((await waitingFor(tx, senderId, [recipient.id])).get(recipient.id)! >= SHARE_LIMITS.waitingPerPerson) throw new LimitError(`Người này đang có ${SHARE_LIMITS.waitingPerPerson} mục bạn gửi chưa trả lời. Hãy đợi họ xem trước khi gửi thêm.`);
    }
    const [row] = await tx
      .insert(shares)
      .values({ senderId, recipientId: recipient.id, senderName, recipientName: recipient.name || recipient.email, kind: input.kind, title: source.title, itemCount: source.itemCount, deckKind: source.deckKind, sourceId: input.sourceId, payload: source.payload })
      .returning();
    return toOutgoing(row);
  });
}

/** One pair of a batch that was not sent, with the status the single route would have answered (404 for a recipient or source that does not exist, 422 for an empty deck or too much text, 429 for a person who has too many things waiting from the caller). */
export type BatchFailure = { recipientId: string; sourceId: string; status: 404 | 422 | 429 };

/** The most people and the most documents one batch carries: a class, and a handful of notes (each pair is a copy of its own, so 20 × 10 is 200 rows). */
export const MAX_BATCH_PEOPLE = 20;
export const MAX_BATCH_SOURCES = 10;

/**
 * Sends several decks or notes to several people in one request (a copy for each pair), so a person picking ten notes for twenty people does not make two hundred
 * requests. The recipients are looked up once; each source is read once, in one transaction, and a row is added for every recipient. A source that cannot be sent
 * (not the caller's, empty, too big) fails for everybody and the others go on; a recipient that is unknown (or blocked the caller) fails for every source. Returns how many were sent and
 * which pairs were not. When `limited`, a person who would have too many things waiting is left out (429) and what the whole call would send must fit in the hour, or it all fails with LimitError.
 */
export async function createSharesBatch(db: Db, senderId: string, input: { recipientIds: string[]; kind: ShareKind; sourceIds: string[] }, senderName: string, limited = true): Promise<{ sent: number; failed: BatchFailure[] }> {
  const recipientIds = [...new Set(input.recipientIds)];
  const sourceIds = [...new Set(input.sourceIds)];
  const known = new Map((await findPeople(db, senderId, recipientIds)).map((r) => [r.id, r] as const));
  const failed: BatchFailure[] = [];
  let valid = recipientIds.filter((id) => known.has(id));
  for (const sourceId of sourceIds) for (const recipientId of recipientIds) if (!known.has(recipientId)) failed.push({ recipientId, sourceId, status: 404 });
  if (limited && valid.length > 0) {
    const waiting = await withUser(db, senderId, async (tx) => {
      await checkAllowance(tx, senderId, valid.length * sourceIds.length);
      return waitingFor(tx, senderId, valid);
    });
    const full = new Set(valid.filter((id) => (waiting.get(id) ?? 0) + sourceIds.length > SHARE_LIMITS.waitingPerPerson));
    for (const sourceId of sourceIds) for (const recipientId of full) failed.push({ recipientId, sourceId, status: 429 });
    valid = valid.filter((id) => !full.has(id));
  }
  let sent = 0;
  for (const sourceId of sourceIds) {
    if (valid.length === 0) break;
    try {
      await withUser(db, senderId, async (tx) => {
        const source = await loadSource(tx, senderId, input.kind, sourceId);
        await tx.insert(shares).values(
          valid.map((recipientId) => {
            const r = known.get(recipientId)!;
            return { senderId, recipientId, senderName, recipientName: r.name || r.email, kind: input.kind, title: source.title, itemCount: source.itemCount, deckKind: source.deckKind, sourceId, payload: source.payload };
          }),
        );
      });
      sent += valid.length;
    } catch (error) {
      if (!(error instanceof NotFoundError) && !(error instanceof InvalidError)) throw error; // the database failing is not a refusal of one document
      const status = error instanceof NotFoundError ? 404 : 422;
      for (const recipientId of valid) failed.push({ recipientId, sourceId, status });
    }
  }
  return { sent, failed };
}

/** What was sent to the caller and is still waiting for an answer, newest first. */
export async function listIncoming(db: Db, userId: string): Promise<IncomingShare[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(shares).where(and(eq(shares.recipientId, userId), eq(shares.status, "pending"))).orderBy(desc(shares.createdAt), desc(shares.id)).limit(50);
    return rows.map((r) => ({ id: r.id, kind: kindOf(r.kind), title: r.title, senderId: r.senderId, senderName: r.senderName, itemCount: r.itemCount, createdAt: iso(r.createdAt) }));
  });
}

/** The most sends one list gives (the "Đã gửi" tab asks for all of it: twenty people a time makes fifteen documents). */
export const MAX_OUTGOING = 300;

/** What the caller sent, newest first, with what became of it (without the content, which can be large). */
export async function listOutgoing(db: Db, userId: string, limit = 30): Promise<OutgoingShare[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select(SHARE_LIST_COLUMNS).from(shares).where(eq(shares.senderId, userId)).orderBy(desc(shares.createdAt), desc(shares.id)).limit(Math.min(Math.max(1, limit), MAX_OUTGOING));
    return rows.map(toOutgoing);
  });
}

export type SentTo = { recipientId: string; sentAt: string; /** What became of it: waiting, added or turned down (a share taken back is left out). */ status: "pending" | "accepted" | "declined" };

/**
 * Who the caller has already sent a deck or a note to, and when they last did, with what became of it, leaving out what was taken back (for the mark in the dialog that sends to
 * several people). When the deck or note is given (`sourceId`) it is matched by that, so a rename does not matter and two decks with one title are told apart; a share made before
 * the source was kept (no `source_id`) and a call without it are matched by kind and title, which is only a hint, never a block. One entry for each person: "pending" if anything
 * they got waits for them, otherwise what became of the latest.
 */
export async function listSentTo(db: Db, userId: string, kind: ShareKind, title: string, sourceId?: string): Promise<SentTo[]> {
  const bySource = sourceId && isUuid(sourceId) ? sourceId : null;
  return withUser(db, userId, async (tx) => {
    const same = bySource ? or(eq(shares.sourceId, bySource), and(isNull(shares.sourceId), eq(shares.title, title))) : eq(shares.title, title);
    const rows = await tx
      .select({ recipientId: shares.recipientId, status: shares.status, createdAt: shares.createdAt })
      .from(shares)
      .where(and(eq(shares.senderId, userId), eq(shares.kind, kind), same, ne(shares.status, "revoked")))
      .orderBy(desc(shares.createdAt), desc(shares.id));
    const byPerson = new Map<string, SentTo>();
    for (const r of rows) {
      const status = statusOf(r.status) as SentTo["status"];
      const seen = byPerson.get(r.recipientId);
      if (!seen) byPerson.set(r.recipientId, { recipientId: r.recipientId, sentAt: iso(r.createdAt), status });
      else if (status === "pending" && seen.status !== "pending") byPerson.set(r.recipientId, { ...seen, status });
    }
    return [...byPerson.values()];
  });
}

/** The keys, in the sender's folder, of the pictures in a deck that was sent to the caller and still waits for an answer (none for a note, or for a key that is not the sender's). */
export async function shareImageKeys(db: Db, userId: string, id: string): Promise<string[]> {
  if (!isUuid(id)) return [];
  return withUser(db, userId, async (tx) => {
    const [share] = await tx.select().from(shares).where(and(eq(shares.id, id), eq(shares.recipientId, userId), eq(shares.status, "pending"), eq(shares.kind, "deck")));
    const raw = Array.isArray((share?.payload as { items?: unknown } | null)?.items) ? ((share!.payload as { items: unknown[] }).items) : [];
    const prefix = share ? `u/${share.senderId}/img/` : "";
    const keys = raw.map((i) => (i && typeof i === "object" ? (i as { img?: unknown }).img : undefined)).filter((k): k is string => typeof k === "string" && k.startsWith(prefix) && !k.includes(".."));
    return [...new Set(keys)];
  });
}

/**
 * The recipient adds a copy to their own data: a deck becomes a deck of theirs with no subject, every card due today (nothing of the
 * sender's schedule comes along), a note becomes a note in the category they chose (Hộp thư when none). The share is claimed and answered in the same transaction, so it can be accepted
 * once. Returns what was made, or null when there is no such share waiting for the caller (not theirs, answered already).
 */
export async function acceptShare(db: Db, userId: string, id: string, now: Date = new Date(), images: Map<string, CopiedImage> = new Map(), categoryId: string | null = null): Promise<{ kind: ShareKind; id: string; /** For a note: the category it went into (null: Hộp thư). */ categoryId?: string | null } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [share] = await tx.select().from(shares).where(and(eq(shares.id, id), eq(shares.recipientId, userId), eq(shares.status, "pending"))).for("update");
    if (!share) return null;
    const payload = (share.payload ?? {}) as Record<string, unknown>;
    let made: { kind: ShareKind; id: string; categoryId?: string | null };
    if (share.kind === "deck") {
      const kind = payload.kind === "quiz" ? "quiz" : "cards";
      const raw = Array.isArray(payload.items) ? payload.items : [];
      const picture = (i: unknown) => (kind === "quiz" && i && typeof i === "object" && typeof (i as { img?: unknown }).img === "string" ? images.get((i as { img: string }).img) : undefined);
      const pairs = raw.map((i) => ({ item: checkItem(kind, i, FULL_LIMITS, { multiline: true }), image: picture(i) })).filter((p): p is { item: DraftItem; image: CopiedImage | undefined } => p.item !== null).slice(0, MAX_ITEMS_PER_DECK);
      const items = pairs.map((p) => p.item);
      if (items.length === 0) throw new InvalidError("id", "Không đọc được nội dung được gửi.");
      const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(decks).where(eq(decks.userId, userId));
      if (Number(count) >= MAX_DECKS) throw new ConflictError("Bạn đã có quá nhiều bộ thẻ.");
      const [deck] = await tx.insert(decks).values({ userId, subjectId: null, title: share.title.slice(0, 300), kind }).returning({ id: decks.id });
      const today = welcomeDay(now);
      const used = [...new Map(pairs.flatMap((p) => (p.image ? [[p.image.id, p.image] as const] : []))).values()];
      if (used.length) await tx.insert(itemImages).values(used.map((c) => ({ id: c.id, userId, storageKey: c.key, mime: c.mime, sizeBytes: c.sizeBytes, status: "ready" })));
      await tx.insert(deckItems).values(
        pairs.map((p, position) => ({ userId, deckId: deck.id, position, question: p.item.q, answer: p.item.a, options: p.item.opts ?? null, answerIndex: p.item.ans ?? null, answerIndexes: p.item.multi ?? null, explanation: p.item.ex ?? null, imageId: p.image?.id ?? null, ease: 2.5, intervalDays: 0, dueDate: today })),
      );
      made = { kind: "deck", id: deck.id };
    } else {
      const parsed = noteFields.blocks.safeParse(payload.blocks ?? []);
      if (!parsed.success) throw new InvalidError("id", "Không đọc được nội dung được gửi.");
      // the category the person chose; one that is not theirs (or is gone since) means Hộp thư rather than a refusal, and the answer says where it went
      const [own] = categoryId && isUuid(categoryId) ? await tx.select({ id: noteCategories.id }).from(noteCategories).where(and(eq(noteCategories.id, categoryId), eq(noteCategories.userId, userId))) : [];
      const [note] = await tx.insert(notes).values({ userId, categoryId: own?.id ?? null, title: share.title.slice(0, 300), blocks: parsed.data as NoteBlock[] }).returning({ id: notes.id });
      made = { kind: "note", id: note.id, categoryId: own?.id ?? null };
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

/**
 * The sender takes back what they sent while nobody has answered it: it goes from pending to revoked, what was in it is forgotten, and it is gone from the
 * recipient's bell. Only the caller's own shares that are still pending change (the row level security of drizzle/0044 says the same); the others are
 * left as they are, so it is the number that changed that tells what happened. When the recipient accepts at the very moment, one of the two
 * wins: `acceptShare` locks the row, so this waits and then finds it answered.
 */
export async function revokeShares(db: Db, userId: string, ids: string[], now: Date = new Date()): Promise<number> {
  const own = [...new Set(ids.filter(isUuid))];
  if (own.length === 0) return 0;
  return withUser(db, userId, async (tx) => {
    const res = await tx
      .update(shares)
      .set({ status: "revoked", respondedAt: now, payload: null })
      .where(and(inArray(shares.id, own), eq(shares.senderId, userId), eq(shares.status, "pending")))
      .returning({ id: shares.id });
    return res.length;
  });
}

export type Blocked = { id: string; name: string; at: string };

/**
 * The recipient blocks the sender of a share they were sent: the sender is added to the people they do not receive from, and everything that sender still has waiting for them is turned
 * down (what was in it is forgotten). Returns who was blocked, or null when there is no such share sent to the caller. Blocking the same person twice is no error.
 */
export async function blockSender(db: Db, userId: string, shareId: string): Promise<{ id: string; name: string } | null> {
  if (!isUuid(shareId)) return null;
  return withUser(db, userId, async (tx) => {
    const [share] = await tx.select({ senderId: shares.senderId, senderName: shares.senderName }).from(shares).where(and(eq(shares.id, shareId), eq(shares.recipientId, userId)));
    if (!share) return null;
    await tx.insert(shareBlocks).values({ userId, blockedId: share.senderId, blockedName: share.senderName.slice(0, 300) }).onConflictDoNothing();
    await tx.update(shares).set({ status: "declined", respondedAt: new Date(), payload: null }).where(and(eq(shares.recipientId, userId), eq(shares.senderId, share.senderId), eq(shares.status, "pending")));
    return { id: share.senderId, name: share.senderName };
  });
}

/** The people the caller blocked, the latest first. */
export async function listBlocked(db: Db, userId: string): Promise<Blocked[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(shareBlocks).where(eq(shareBlocks.userId, userId)).orderBy(desc(shareBlocks.createdAt), asc(shareBlocks.blockedId));
    return rows.map((r) => ({ id: r.blockedId, name: r.blockedName, at: iso(r.createdAt) }));
  });
}

/** Takes somebody off the blocked people. false when they were not blocked. */
export async function unblock(db: Db, userId: string, blockedId: string): Promise<boolean> {
  if (!isUuid(blockedId)) return false;
  return withUser(db, userId, async (tx) => (await tx.delete(shareBlocks).where(and(eq(shareBlocks.userId, userId), eq(shareBlocks.blockedId, blockedId))).returning({ id: shareBlocks.blockedId })).length > 0);
}
