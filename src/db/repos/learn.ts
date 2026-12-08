import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { ConflictError, InvalidError, NotFoundError } from "@/db/errors";
import { assertOwnImages } from "@/db/repos/item-images";
import { deckItems, decks, documents, subjects } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { live } from "@/db/scope";
import { isUuid, withUser } from "@/db/with-user";

/**
 * Học tập on the server: decks with their cards or questions (and where each one is in the spaced repetition), the documents the
 * person added, and the numbers of Tiến độ. Everything goes through withUser(), so a person only ever reaches their own rows.
 */

export const MAX_DECKS = 200;
export const MAX_ITEMS_PER_DECK = 500;
/** What one person may keep: at most this many documents and this many bytes in all (the bucket's free space is shared by everybody). */
export const MAX_DOCUMENTS = 100;
export const MAX_DOCUMENT_BYTES_PER_USER = 200 * 1024 * 1024;
const mb = (bytes: number) => `${Math.max(0.1, Math.round(bytes / 104_857.6) / 10)} MB`;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** 'YYYY-MM-DD' that is a real calendar day. */
export const isRealDay = (day: string) => DAY.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

const codeOf = (x: unknown) => (x && typeof x === "object" && "code" in x ? (x as { code?: unknown }).code : undefined);
const hasCode = (e: unknown, code: string) => codeOf(e) === code || codeOf((e as { cause?: unknown } | null)?.cause) === code;

export type ItemRecord = {
  id: string;
  q: string;
  a: string;
  opts?: string[];
  ans?: number;
  /** Two or more right answers: the positions of all of them (`ans` is the first). Absent for one. */
  multi?: number[];
  ex?: string;
  /** A question's picture: the id of a row of `item_images` (db/repos/item-images.ts). */
  img?: string;
  ease: number;
  ivl: number;
  /** The day it is due, 'YYYY-MM-DD'. */
  dueDate: string;
  /** Where it stands in the current pass through the deck (0 not done yet, 1 right, 2 wrong); absent = never recorded. */
  res?: 0 | 1 | 2;
};
export type ItemInput = Omit<ItemRecord, "id"> & { id?: string };
export type DeckRecord = {
  id: string;
  subjectId: string | null;
  title: string;
  kind: "cards" | "quiz";
  items: ItemRecord[];
  /** When it was last studied (ISO), null = never. */
  lastAt: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
  /** "Tạm dừng ôn" and the last day of it ('YYYY-MM-DD', null = until resumed). */
  paused: boolean;
  pausedUntil: string | null;
};
export type DeckInput = { subjectId: string | null; title: string; kind: "cards" | "quiz"; items: ItemInput[]; lastAt?: string | null; paused?: boolean; pausedUntil?: string | null };

const toItem = (r: typeof deckItems.$inferSelect): ItemRecord => ({
  id: r.id,
  q: r.question,
  a: r.answer,
  ...(r.options ? { opts: r.options } : {}),
  ...(r.answerIndex !== null ? { ans: r.answerIndex } : {}),
  ...(r.answerIndexes && r.answerIndexes.length >= 2 ? { multi: [...r.answerIndexes] } : {}),
  ...(r.explanation ? { ex: r.explanation } : {}),
  ...(r.imageId ? { img: r.imageId } : {}),
  ease: r.ease,
  ivl: r.intervalDays,
  dueDate: r.dueDate,
  ...(r.lastResult === 0 || r.lastResult === 1 || r.lastResult === 2 ? { res: r.lastResult } : {}),
});

const toDeck = (d: typeof decks.$inferSelect, items: (typeof deckItems.$inferSelect)[]): DeckRecord => ({
  id: d.id,
  subjectId: d.subjectId,
  title: d.title,
  kind: d.kind === "quiz" ? "quiz" : "cards",
  items: items.filter((i) => i.deckId === d.id).map(toItem),
  lastAt: d.lastAt ? d.lastAt.toISOString() : null,
  archivedAt: d.archivedAt ? d.archivedAt.toISOString() : null,
  deletedAt: d.deletedAt ? d.deletedAt.toISOString() : null,
  paused: d.paused,
  pausedUntil: d.paused ? d.pausedUntil : null,
});

/** A subject must be this person's (or none); anything else is "not found". */
async function assertOwnSubject(tx: Tx, userId: string, subjectId: string | null | undefined) {
  if (subjectId === null || subjectId === undefined) return;
  if (!isUuid(subjectId)) throw new NotFoundError("subject");
  const [row] = await tx.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.userId, userId), eq(subjects.id, subjectId)));
  if (!row) throw new NotFoundError("subject");
}

const itemRow = (userId: string, deckId: string, i: ItemInput, position: number) => ({
  ...(i.id ? { id: i.id } : {}),
  userId,
  deckId,
  position,
  question: i.q,
  answer: i.a,
  options: i.opts ?? null,
  answerIndex: i.ans ?? null,
  answerIndexes: i.multi && i.multi.length >= 2 ? i.multi : null,
  explanation: i.ex ?? null,
  imageId: i.img ?? null,
  ease: i.ease,
  intervalDays: i.ivl,
  dueDate: i.dueDate,
  lastResult: i.res ?? null,
});

/** The person's decks with their items. `scope: "all"` also returns the archived and the deleted ones (the browser needs them for Lưu trữ and Hoàn tác). */
export async function listDecks(db: Db, userId: string, opts: { scope?: "live" | "all" } = {}): Promise<DeckRecord[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(decks)
      .where(and(eq(decks.userId, userId), opts.scope === "all" ? undefined : live(decks)))
      .orderBy(asc(decks.createdAt), asc(decks.id));
    if (!rows.length) return [];
    const items = await tx
      .select()
      .from(deckItems)
      .where(and(eq(deckItems.userId, userId), inArray(deckItems.deckId, rows.map((r) => r.id))))
      .orderBy(asc(deckItems.position), asc(deckItems.id));
    return rows.map((r) => toDeck(r, items));
  });
}

/** A new deck with its items (the browser may send the uuids it already shows; an id already used, by anybody, is a ConflictError). */
export async function createDeck(db: Db, userId: string, input: DeckInput, opts: { id?: string } = {}): Promise<DeckRecord> {
  if (opts.id !== undefined && !isUuid(opts.id)) throw new NotFoundError("id");
  if (input.items.length > MAX_ITEMS_PER_DECK) throw new InvalidError("items", "Bộ thẻ có quá nhiều mục.");
  try {
    return await withUser(db, userId, async (tx) => {
      await assertOwnSubject(tx, userId, input.subjectId);
      if (input.items.some((i) => i.img)) {
        if (input.kind !== "quiz") throw new InvalidError("img", "Chỉ câu trắc nghiệm mới có hình.");
        await assertOwnImages(tx, userId, input.items.map((i) => i.img));
      }
      const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(decks).where(eq(decks.userId, userId));
      if (Number(count) >= MAX_DECKS) throw new InvalidError("title", "Bạn đã có quá nhiều bộ thẻ.");
      const [deck] = await tx
        .insert(decks)
        .values({ ...(opts.id ? { id: opts.id } : {}), userId, subjectId: input.subjectId, title: input.title, kind: input.kind, lastAt: input.lastAt ? new Date(input.lastAt) : null, ...pauseColumns(input) })
        .returning();
      const items = input.items.length ? await tx.insert(deckItems).values(input.items.map((i, p) => itemRow(userId, deck.id, i, p))).returning() : [];
      return toDeck(deck, items);
    });
  } catch (e) {
    if (hasCode(e, "23505")) throw new ConflictError();
    throw e;
  }
}

export type DeckPatch = { title?: string; subjectId?: string | null; lastAt?: string | null; paused?: boolean; pausedUntil?: string | null };

/** The pause as the columns hold it: the end day only means something while the deck is paused. */
function pauseColumns(p: { paused?: boolean; pausedUntil?: string | null }): { paused?: boolean; pausedUntil?: string | null } {
  if (p.paused === undefined && p.pausedUntil === undefined) return {};
  if (p.paused === false) return { paused: false, pausedUntil: null };
  if (p.pausedUntil && !isRealDay(p.pausedUntil)) throw new InvalidError("pausedUntil", "Ngày không hợp lệ.");
  return { ...(p.paused !== undefined ? { paused: p.paused } : {}), ...(p.pausedUntil !== undefined ? { pausedUntil: p.pausedUntil } : {}) };
}

/** null when the deck is not this person's. */
export async function updateDeck(db: Db, userId: string, id: string, patch: DeckPatch): Promise<DeckRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    await assertOwnSubject(tx, userId, patch.subjectId);
    const set: Partial<typeof decks.$inferInsert> = { updatedAt: new Date() };
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.subjectId !== undefined) set.subjectId = patch.subjectId;
    if (patch.lastAt !== undefined) set.lastAt = patch.lastAt ? new Date(patch.lastAt) : null;
    Object.assign(set, pauseColumns(patch));
    const [row] = await tx.update(decks).set(set).where(and(eq(decks.id, id), eq(decks.userId, userId), live(decks))).returning();
    if (!row) return null;
    const items = await tx.select().from(deckItems).where(and(eq(deckItems.userId, userId), eq(deckItems.deckId, id))).orderBy(asc(deckItems.position), asc(deckItems.id));
    return toDeck(row, items);
  });
}

/** Where one item is in the spaced repetition. false when the deck or the item is not this person's. */
export async function setItemState(db: Db, userId: string, deckId: string, itemId: string, state: { ease: number; ivl: number; dueDate: string; res?: 0 | 1 | 2 }): Promise<boolean> {
  if (!isUuid(deckId) || !isUuid(itemId) || !isRealDay(state.dueDate)) return false;
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .update(deckItems)
      .set({ ease: state.ease, intervalDays: state.ivl, dueDate: state.dueDate, ...(state.res !== undefined ? { lastResult: state.res } : {}), updatedAt: new Date() })
      .where(and(eq(deckItems.id, itemId), eq(deckItems.deckId, deckId), eq(deckItems.userId, userId)))
      .returning({ id: deckItems.id });
    return rows.length > 0;
  });
}

/** Where several items of one deck are in the spaced repetition after a change of many at once (a new pass, a spread of overdue items). The ones that are not this person's deck are not found: false. */
export async function setItemStates(db: Db, userId: string, deckId: string, states: { id: string; ease: number; ivl: number; dueDate: string; res?: 0 | 1 | 2 }[]): Promise<boolean> {
  if (!isUuid(deckId) || states.some((s) => !isUuid(s.id) || !isRealDay(s.dueDate))) return false;
  return withUser(db, userId, async (tx) => {
    const [deck] = await tx.select({ id: decks.id }).from(decks).where(and(eq(decks.id, deckId), eq(decks.userId, userId)));
    if (!deck) return false;
    if (states.length === 0) return true;
    const values = sql.join(states.map((s) => sql`(${s.id}::uuid, ${s.ease}::double precision, ${s.ivl}::integer, ${s.dueDate}::date, ${s.res ?? null}::smallint)`), sql`, `);
    await tx.execute(sql`
      update deck_items as d set ease = v.ease, interval_days = v.ivl, due_date = v.due, last_result = coalesce(v.res, d.last_result), updated_at = now()
      from (values ${values}) as v(id, ease, ivl, due, res)
      where d.id = v.id and d.deck_id = ${deckId}::uuid and d.user_id = ${userId}::uuid`);
    return true;
  });
}

/** "Bắt đầu lại": a new pass through the deck, so every item is "not done yet" for its bar. The schedule is not touched. false when the deck is not this person's. */
export async function restartResults(db: Db, userId: string, deckId: string): Promise<boolean> {
  if (!isUuid(deckId)) return false;
  return withUser(db, userId, async (tx) => {
    const [deck] = await tx.select({ id: decks.id }).from(decks).where(and(eq(decks.id, deckId), eq(decks.userId, userId)));
    if (!deck) return false;
    await tx.update(deckItems).set({ lastResult: 0, updatedAt: new Date() }).where(and(eq(deckItems.userId, userId), eq(deckItems.deckId, deckId)));
    return true;
  });
}

/** A card has no options; a question has two to eight and one right answer among them (or two or more: `multi`, in order, each one an option, the first one is `ans`). */
function assertItemFits(kind: string, i: { opts?: string[] | null; ans?: number | null; multi?: number[] | null }) {
  const hasOpts = Boolean(i.opts && i.opts.length > 0);
  if (kind === "quiz") {
    if (!hasOpts || i.ans === undefined || i.ans === null || i.ans >= (i.opts as string[]).length) throw new InvalidError("opts", "Câu trắc nghiệm cần các phương án và một đáp án đúng.");
    if (i.multi && i.multi.length > 0) {
      const sorted = i.multi.every((x, k) => Number.isInteger(x) && x >= 0 && x < (i.opts as string[]).length && (k === 0 || x > (i.multi as number[])[k - 1]));
      if (i.multi.length < 2 || !sorted || i.multi[0] !== i.ans) throw new InvalidError("multi", "Các đáp án đúng phải khác nhau, theo thứ tự và là các phương án có thật.");
    }
  } else if (hasOpts || (i.ans !== undefined && i.ans !== null) || (i.multi && i.multi.length > 0)) {
    throw new InvalidError("opts", "Thẻ ghi nhớ không có phương án.");
  }
}

/** Adds one card or question to the end of a deck. null when the deck is not this person's (or is put away). */
export async function addItem(db: Db, userId: string, deckId: string, input: ItemInput): Promise<ItemRecord | null> {
  if (!isUuid(deckId) || (input.id !== undefined && !isUuid(input.id)) || !isRealDay(input.dueDate)) return null;
  try {
    return await withUser(db, userId, async (tx) => {
      const [deck] = await tx.select().from(decks).where(and(eq(decks.id, deckId), eq(decks.userId, userId), live(decks)));
      if (!deck) return null;
      assertItemFits(deck.kind, input);
      if (input.img) {
        if (deck.kind !== "quiz") throw new InvalidError("img", "Chỉ câu trắc nghiệm mới có hình.");
        await assertOwnImages(tx, userId, [input.img]);
      }
      const [{ count, next }] = await tx
        .select({ count: sql<number>`count(*)::int`, next: sql<number>`coalesce(max(${deckItems.position}), -1) + 1` })
        .from(deckItems)
        .where(and(eq(deckItems.userId, userId), eq(deckItems.deckId, deckId)));
      if (Number(count) >= MAX_ITEMS_PER_DECK) throw new InvalidError("items", "Bộ thẻ có quá nhiều mục.");
      const [row] = await tx.insert(deckItems).values(itemRow(userId, deckId, input, Number(next))).returning();
      return toItem(row);
    });
  } catch (e) {
    if (hasCode(e, "23505")) throw new ConflictError();
    throw e;
  }
}

/** `multi: []` goes back to one right answer; leaving `multi` out keeps what the item has. `img: ""` takes the picture away. */
export type ItemPatch = { q?: string; a?: string; opts?: string[]; ans?: number; multi?: number[]; ex?: string; img?: string };

/** Changes what is written on an item (not where it is in the schedule). null when the deck or the item is not this person's. */
export async function updateItem(db: Db, userId: string, deckId: string, itemId: string, patch: ItemPatch): Promise<ItemRecord | null> {
  if (!isUuid(deckId) || !isUuid(itemId)) return null;
  return withUser(db, userId, async (tx) => {
    const [deck] = await tx.select().from(decks).where(and(eq(decks.id, deckId), eq(decks.userId, userId), live(decks)));
    if (!deck) return null;
    const [cur] = await tx.select().from(deckItems).where(and(eq(deckItems.id, itemId), eq(deckItems.deckId, deckId), eq(deckItems.userId, userId)));
    if (!cur) return null;
    const next = {
      question: patch.q ?? cur.question,
      answer: patch.a ?? cur.answer,
      options: patch.opts ?? cur.options,
      answerIndex: patch.ans ?? cur.answerIndex,
      answerIndexes: patch.multi === undefined ? cur.answerIndexes : patch.multi.length >= 2 ? patch.multi : null,
      explanation: patch.ex === undefined ? cur.explanation : patch.ex === "" ? null : patch.ex,
      imageId: patch.img === undefined ? cur.imageId : patch.img === "" ? null : patch.img,
    };
    assertItemFits(deck.kind, { opts: next.options, ans: next.answerIndex, multi: next.answerIndexes });
    if (next.imageId && next.imageId !== cur.imageId) {
      if (deck.kind !== "quiz") throw new InvalidError("img", "Chỉ câu trắc nghiệm mới có hình.");
      await assertOwnImages(tx, userId, [next.imageId]);
    }
    const [row] = await tx.update(deckItems).set({ ...next, updatedAt: new Date() }).where(eq(deckItems.id, itemId)).returning();
    return toItem(row);
  });
}

/** Takes one card or question out of a deck. true when it was there. */
export async function deleteItem(db: Db, userId: string, deckId: string, itemId: string): Promise<boolean> {
  if (!isUuid(deckId) || !isUuid(itemId)) return false;
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(deckItems).where(and(eq(deckItems.id, itemId), eq(deckItems.deckId, deckId), eq(deckItems.userId, userId))).returning({ id: deckItems.id });
    return gone.length > 0;
  });
}

/** Deletes a deck and its items for good. true when a deck was deleted. */
export async function deleteDeck(db: Db, userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(decks).where(and(eq(decks.id, id), eq(decks.userId, userId))).returning({ id: decks.id });
    return gone.length > 0;
  });
}

export type ImportDeck = DeckInput & { localId: string; archivedAt?: string | null; deletedAt?: string | null };

/**
 * Brings the decks of the owner's browser into their account, once: one transaction, at most 50, each with new uuids for the deck
 * and its items, its schedule, and its archive and delete times. A subject that is not theirs becomes "no subject".
 */
export async function importDecks(db: Db, userId: string, items: ImportDeck[]): Promise<{ localId: string; id: string }[]> {
  return withUser(db, userId, async (tx) => {
    const own = new Set((await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.userId, userId))).map((s) => s.id));
    const out: { localId: string; id: string }[] = [];
    for (const d of items.slice(0, 50)) {
      const [row] = await tx
        .insert(decks)
        .values({
          userId,
          subjectId: d.subjectId && own.has(d.subjectId) ? d.subjectId : null,
          title: d.title,
          kind: d.kind,
          lastAt: d.lastAt ? new Date(d.lastAt) : null,
          archivedAt: d.archivedAt ? new Date(d.archivedAt) : null,
          deletedAt: d.deletedAt ? new Date(d.deletedAt) : null,
        })
        .returning({ id: decks.id });
      const list = d.items.slice(0, MAX_ITEMS_PER_DECK);
      if (list.length) await tx.insert(deckItems).values(list.map((i, p) => itemRow(userId, row.id, { ...i, id: undefined }, p)));
      out.push({ localId: d.localId, id: row.id });
    }
    return out;
  });
}

/* ---------- documents ---------- */

export type DocumentRecord = {
  id: string;
  name: string;
  subjectId: string | null;
  /** "PDF", "PPTX", "DOCX" or "ẢNH". */
  ext: string;
  sizeBytes: number;
  /** A file is stored for it (it can be opened). */
  hasFile: boolean;
  status: "uploading" | "ready" | "nofile";
  createdAt: string;
};
type DocRow = typeof documents.$inferSelect;
const toDocument = (r: DocRow): DocumentRecord => ({
  id: r.id,
  name: r.name,
  subjectId: r.subjectId,
  ext: r.ext,
  sizeBytes: r.sizeBytes,
  hasFile: r.status === "ready" && !!r.storageKey,
  status: r.status === "ready" ? "ready" : r.status === "nofile" ? "nofile" : "uploading",
  createdAt: r.createdAt.toISOString(),
});

/** The documents the person can use: the ones with a file there, and the ones noted down with no file. A file still being uploaded is not listed. */
export async function listDocuments(db: Db, userId: string): Promise<DocumentRecord[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(documents)
      .where(and(eq(documents.userId, userId), sql`${documents.status} <> 'uploading'`))
      .orderBy(asc(documents.createdAt), asc(documents.id));
    return rows.map(toDocument);
  });
}

/** A document about to be uploaded (status 'uploading'), or noted down with no file. `storageKey` is made by the route, from the person's id and this id. */
export async function createDocument(
  db: Db,
  userId: string,
  input: { id: string; name: string; ext: string; sizeBytes: number; subjectId: string | null; storageKey: string | null },
): Promise<DocumentRecord> {
  if (!isUuid(input.id)) throw new NotFoundError("id");
  try {
    return await withUser(db, userId, async (tx) => {
      await assertOwnSubject(tx, userId, input.subjectId);
      // an upload that never finished (the browser was closed, the network dropped) stops counting after an hour
      const [{ count, bytes }] = await tx
        .select({ count: sql<number>`count(*)::int`, bytes: sql<number>`coalesce(sum(${documents.sizeBytes}), 0)::bigint` })
        .from(documents)
        .where(and(eq(documents.userId, userId), sql`(${documents.status} <> 'uploading' or ${documents.createdAt} > now() - interval '1 hour')`));
      if (Number(count) >= MAX_DOCUMENTS) throw new InvalidError("size", `Bạn đã có ${MAX_DOCUMENTS} tài liệu, là mức tối đa. Hãy xóa bớt rồi thử lại.`);
      if (Number(bytes) + input.sizeBytes > MAX_DOCUMENT_BYTES_PER_USER) {
        throw new InvalidError("size", `Không đủ chỗ: bạn đã dùng ${mb(Number(bytes))} trên ${mb(MAX_DOCUMENT_BYTES_PER_USER)}. Hãy xóa bớt tài liệu rồi thử lại.`);
      }
      const [row] = await tx
        .insert(documents)
        .values({ id: input.id, userId, subjectId: input.subjectId, name: input.name, ext: input.ext, sizeBytes: input.sizeBytes, storageKey: input.storageKey, status: input.storageKey ? "uploading" : "nofile" })
        .returning();
      return toDocument(row);
    });
  } catch (e) {
    if (hasCode(e, "23505")) throw new ConflictError();
    throw e;
  }
}

/** The storage key of one of the person's documents (null when it is not theirs or has no file). */
export async function getDocumentKey(db: Db, userId: string, id: string): Promise<{ key: string; name: string; status: string; sizeBytes: number } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(documents).where(and(eq(documents.id, id), eq(documents.userId, userId)));
    return row?.storageKey ? { key: row.storageKey, name: row.name, status: row.status, sizeBytes: Number(row.sizeBytes) } : null;
  });
}

/** The file has arrived (the route checked it in storage): the document can be used. null when it is not the person's. */
export async function markDocumentReady(db: Db, userId: string, id: string, sizeBytes: number): Promise<DocumentRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx
      .update(documents)
      .set({ status: "ready", sizeBytes })
      .where(and(eq(documents.id, id), eq(documents.userId, userId), sql`${documents.storageKey} is not null`))
      .returning();
    return row ? toDocument(row) : null;
  });
}

/** Removes the row of a document (and returns its key, so the route can remove the file). null when it is not the person's. */
export async function deleteDocument(db: Db, userId: string, id: string): Promise<{ key: string | null } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.delete(documents).where(and(eq(documents.id, id), eq(documents.userId, userId))).returning({ key: documents.storageKey });
    return row ? { key: row.key } : null;
  });
}

/** Documents noted down in the owner's browser (no file), brought in once. A subject that is not theirs becomes "no subject". */
export async function importDocuments(
  db: Db,
  userId: string,
  items: { localId: string; name: string; ext: string; subjectId: string | null; addedAt?: string | null }[],
): Promise<{ localId: string; id: string }[]> {
  return withUser(db, userId, async (tx) => {
    const own = new Set((await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.userId, userId))).map((s) => s.id));
    const out: { localId: string; id: string }[] = [];
    for (const d of items.slice(0, 200)) {
      const [row] = await tx
        .insert(documents)
        .values({ userId, subjectId: d.subjectId && own.has(d.subjectId) ? d.subjectId : null, name: d.name, ext: d.ext, status: "nofile", ...(d.addedAt ? { createdAt: new Date(d.addedAt) } : {}) })
        .returning({ id: documents.id });
      out.push({ localId: d.localId, id: row.id });
    }
    return out;
  });
}

/* ---------- review numbers ---------- */

export type TallyRecord = { day: string; subjectId: string | null; n: number; right: number; /** Answers on items never answered before (0 when left out). */ fresh?: number };

/** The numbers of the last `days` days (60 by default, what the browser keeps). */
export async function listTally(db: Db, userId: string, opts: { days?: number } = {}): Promise<TallyRecord[]> {
  const days = Math.min(Math.max(1, Math.floor(opts.days ?? 60)), 400);
  return withUser(db, userId, async (tx) => {
    const res = await tx.execute(
      sql`select day::text as day, subject_id as "subjectId", n, "right", fresh from review_tally where user_id = ${userId} and day > current_date - ${days}::int order by day, subject_id nulls first`,
    );
    return (res.rows as { day: string; subjectId: string | null; n: number; right: number; fresh: number }[]).map((r) => ({ day: r.day, subjectId: r.subjectId, n: Number(r.n), right: Number(r.right), fresh: Number(r.fresh) }));
  });
}

/** Sets what was reviewed on one day for one subject (null = none); 0 items removes the entry. `right` cannot be more than `n`. */
export async function setTally(db: Db, userId: string, entry: TallyRecord): Promise<void> {
  if (!isRealDay(entry.day) || (entry.subjectId !== null && !isUuid(entry.subjectId))) throw new NotFoundError("tally");
  if (entry.right > entry.n || entry.n < 0 || entry.right < 0) throw new InvalidError("right", "Số lần nhớ đúng không thể nhiều hơn số lần ôn.");
  const fresh = entry.fresh ?? 0;
  if (fresh < 0 || fresh > entry.n) throw new InvalidError("fresh", "Số mục mới không thể nhiều hơn số lần ôn.");
  await withUser(db, userId, async (tx) => {
    await assertOwnSubject(tx, userId, entry.subjectId);
    const nil = sql`'00000000-0000-0000-0000-000000000000'::uuid`;
    if (entry.n === 0) {
      await tx.execute(sql`delete from review_tally where user_id = ${userId} and day = ${entry.day}::date and coalesce(subject_id, ${nil}) = coalesce(${entry.subjectId}::uuid, ${nil})`);
      return;
    }
    await tx.execute(sql`
      insert into review_tally (user_id, day, subject_id, n, "right", fresh) values (${userId}, ${entry.day}::date, ${entry.subjectId}::uuid, ${entry.n}, ${entry.right}, ${fresh})
      on conflict (user_id, day, (coalesce(subject_id, ${nil}))) do update set n = excluded.n, "right" = excluded."right", fresh = excluded.fresh`);
  });
}
