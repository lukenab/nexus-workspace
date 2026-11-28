import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { ConflictError, InvalidError, NotFoundError } from "@/db/errors";
import { noteCategories, notes } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { live } from "@/db/scope";
import { isUuid, withUser } from "@/db/with-user";
import { NOTE_CATEGORY_NAME_MAX, NOTE_CATEGORY_RESERVED_NAME } from "@/config/notes";
import type { NoteBlock } from "@/types/nexus";

export type CategoryRecord = { id: string; name: string; color: string; position: number };
export type NoteRecord = {
  id: string;
  categoryId: string | null;
  title: string;
  pinned: boolean;
  draft: string;
  blocks: NoteBlock[];
  /** 'manual', or 'gmail' for emails saved from the mailbox. */
  source: "manual" | "gmail";
  /** Put away (Lưu trữ) and "Xóa vĩnh viễn" times; the archive functions set them, not the note routes. */
  archivedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
export type NoteInput = Partial<Pick<NoteRecord, "categoryId" | "title" | "pinned" | "draft" | "blocks" | "source">>;

const toNote = (r: typeof notes.$inferSelect): NoteRecord => ({
  id: r.id,
  categoryId: r.categoryId,
  title: r.title,
  pinned: r.pinned,
  draft: r.draft,
  blocks: r.blocks,
  source: r.source === "gmail" ? "gmail" : "manual",
  archivedAt: r.archivedAt,
  deletedAt: r.deletedAt,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

const codeOf = (x: unknown) => (x && typeof x === "object" && "code" in x ? (x as { code?: unknown }).code : undefined);
/** The database refused a second row with the same unique value (an id already used, a name already taken). */
const isUniqueViolation = (e: unknown) => codeOf(e) === "23505" || codeOf((e as { cause?: unknown } | null)?.cause) === "23505";

/** A category must be this person's (or null for none); anything else is "not found". */
async function assertOwnCategory(tx: Tx, userId: string, categoryId: string | null | undefined) {
  if (categoryId == null) return;
  if (!isUuid(categoryId)) throw new NotFoundError("category");
  const [row] = await tx.select({ id: noteCategories.id }).from(noteCategories).where(and(eq(noteCategories.id, categoryId), eq(noteCategories.userId, userId)));
  if (!row) throw new NotFoundError("category");
}

export async function listCategories(db: Db, userId: string): Promise<CategoryRecord[]> {
  return withUser(db, userId, (tx) =>
    tx
      .select({ id: noteCategories.id, name: noteCategories.name, color: noteCategories.color, position: noteCategories.position })
      .from(noteCategories)
      .where(eq(noteCategories.userId, userId))
      .orderBy(asc(noteCategories.position), asc(noteCategories.name), asc(noteCategories.id)),
  );
}

/** The name rules: not empty, at most 40 characters, not "Hộp thư" (that is where notes without a category are). null when fine. */
export function checkCategoryName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Hãy đặt tên cho mục.";
  if (name.length > NOTE_CATEGORY_NAME_MAX) return `Tên mục tối đa ${NOTE_CATEGORY_NAME_MAX} ký tự.`;
  if (name.toLocaleLowerCase("vi") === NOTE_CATEGORY_RESERVED_NAME.toLocaleLowerCase("vi")) return "Tên này đã dùng cho Hộp thư.";
  return null;
}

/** A new category (the client may send the uuid it already shows). A name already taken (ignoring case) is refused with 422. */
export async function createCategory(db: Db, userId: string, input: { name: string; color?: string }, opts: { id?: string } = {}): Promise<CategoryRecord> {
  if (opts.id !== undefined && !isUuid(opts.id)) throw new NotFoundError("id");
  const problem = checkCategoryName(input.name);
  if (problem) throw new InvalidError("name", problem);
  const name = input.name.trim();
  try {
    return await withUser(db, userId, async (tx) => {
      const same = await tx
        .select({ id: noteCategories.id })
        .from(noteCategories)
        .where(and(eq(noteCategories.userId, userId), sql`lower(${noteCategories.name}) = lower(${name})`));
      if (same.length) throw new InvalidError("name", "Đã có mục tên này.");
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${noteCategories.position}), 0) + 1` })
        .from(noteCategories)
        .where(eq(noteCategories.userId, userId));
      const [row] = await tx
        .insert(noteCategories)
        .values({ ...(opts.id ? { id: opts.id } : {}), userId, name, ...(input.color ? { color: input.color } : {}), position: Number(next) })
        .returning({ id: noteCategories.id, name: noteCategories.name, color: noteCategories.color, position: noteCategories.position });
      return row;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError();
    throw e;
  }
}

export type ImportCategory = { localId: string; name: string; color?: string };

/**
 * Brings the categories of the owner's browser into their account, once. A name the person already has (ignoring case) returns its id,
 * so calling it twice makes no copies; a name that is not allowed gets no id (its notes go to Hộp thư). Returns an id per local id.
 */
export async function importCategories(db: Db, userId: string, items: ImportCategory[]): Promise<{ localId: string; id: string | null }[]> {
  return withUser(db, userId, async (tx) => {
    const have = await tx.select({ id: noteCategories.id, name: noteCategories.name }).from(noteCategories).where(eq(noteCategories.userId, userId));
    const byName = new Map(have.map((c) => [c.name.toLocaleLowerCase("vi"), c.id]));
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${noteCategories.position}), 0) + 1` })
      .from(noteCategories)
      .where(eq(noteCategories.userId, userId));
    let position = Number(next);
    const out: { localId: string; id: string | null }[] = [];
    for (const item of items.slice(0, 100)) {
      if (checkCategoryName(item.name)) {
        out.push({ localId: item.localId, id: null });
        continue;
      }
      const name = item.name.trim();
      const key = name.toLocaleLowerCase("vi");
      let id = byName.get(key);
      if (!id) {
        const [row] = await tx
          .insert(noteCategories)
          .values({ userId, name, ...(item.color ? { color: item.color } : {}), position: position++ })
          .returning({ id: noteCategories.id });
        id = row.id;
        byName.set(key, id);
      }
      out.push({ localId: item.localId, id });
    }
    return out;
  });
}

/** Renames and/or recolors a category (the same name rules as a new one; a name another category has, ignoring case, is refused with 422). null when it is not this person's. */
export async function updateCategory(db: Db, userId: string, id: string, patch: { name?: string; color?: string }): Promise<CategoryRecord | null> {
  if (!isUuid(id)) return null;
  const set: { name?: string; color?: string } = {};
  if (patch.name !== undefined) {
    const problem = checkCategoryName(patch.name);
    if (problem) throw new InvalidError("name", problem);
    set.name = patch.name.trim();
  }
  if (patch.color !== undefined) set.color = patch.color;
  if (Object.keys(set).length === 0) throw new InvalidError("name", "Không có gì để đổi.");
  try {
    return await withUser(db, userId, async (tx) => {
      if (set.name !== undefined) {
        const same = await tx
          .select({ id: noteCategories.id })
          .from(noteCategories)
          .where(and(eq(noteCategories.userId, userId), sql`lower(${noteCategories.name}) = lower(${set.name})`, sql`${noteCategories.id} <> ${id}`));
        if (same.length) throw new InvalidError("name", "Đã có mục tên này.");
      }
      const [row] = await tx
        .update(noteCategories)
        .set(set)
        .where(and(eq(noteCategories.id, id), eq(noteCategories.userId, userId)))
        .returning({ id: noteCategories.id, name: noteCategories.name, color: noteCategories.color, position: noteCategories.position });
      return row ?? null;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError();
    throw e;
  }
}

/** Notes of a deleted category lose it (they show in "Hộp thư"); false when it is not this person's. */
export async function deleteCategory(db: Db, userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    await tx.update(notes).set({ categoryId: null }).where(and(eq(notes.categoryId, id), eq(notes.userId, userId)));
    const gone = await tx.delete(noteCategories).where(and(eq(noteCategories.id, id), eq(noteCategories.userId, userId))).returning({ id: noteCategories.id });
    return gone.length > 0;
  });
}

export async function listNotes(db: Db, userId: string): Promise<NoteRecord[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(notes).where(and(eq(notes.userId, userId), live(notes))).orderBy(desc(notes.pinned), desc(notes.updatedAt));
    return rows.map(toNote);
  });
}

export type NotePage = { items: NoteRecord[]; nextCursor: string | null };

/**
 * The person's notes a page at a time (at most 100), in a stable order (by id) with a keyset cursor. `scope: "live"` is what the
 * pages show; `"all"` also returns archived and deleted ones (the browser needs them for Lưu trữ and for undo).
 */
export async function listNotesPage(db: Db, userId: string, opts: { scope?: "live" | "all"; limit?: number; cursor?: string | null } = {}): Promise<NotePage> {
  const limit = Math.min(Math.max(1, Math.floor(opts.limit ?? 50)), 100);
  const after = isUuid(opts.cursor) ? gt(notes.id, opts.cursor) : undefined;
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select()
      .from(notes)
      .where(and(eq(notes.userId, userId), opts.scope === "all" ? undefined : live(notes), after))
      .orderBy(asc(notes.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return { items: page.map(toNote), nextCursor: rows.length > limit && last ? last.id : null };
  });
}

/** null when the note does not exist for this person (answer 404). */
export async function getNote(db: Db, userId: string, id: string): Promise<NoteRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(notes).where(and(eq(notes.id, id), eq(notes.userId, userId), live(notes)));
    return row ? toNote(row) : null;
  });
}

/** A new note. The client may send the uuid it already shows; an id that is already used (by anybody) is a ConflictError. */
export async function createNote(db: Db, userId: string, input: NoteInput, opts: { id?: string } = {}): Promise<NoteRecord> {
  if (opts.id !== undefined && !isUuid(opts.id)) throw new NotFoundError("id");
  try {
    return await withUser(db, userId, async (tx) => {
      await assertOwnCategory(tx, userId, input.categoryId);
      const [row] = await tx
        .insert(notes)
        .values({
          ...(opts.id ? { id: opts.id } : {}),
          userId,
          categoryId: input.categoryId ?? null,
          title: input.title ?? "",
          pinned: input.pinned ?? false,
          draft: input.draft ?? "",
          blocks: input.blocks ?? [],
          source: input.source ?? "manual",
        })
        .returning();
      return toNote(row);
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError();
    throw e;
  }
}

/**
 * Changes the given fields. null when the note is not this person's. With `expectedUpdatedAt` (what the client last saw) the change is
 * refused with a ConflictError when the note changed since (the row is locked while it is checked, so two requests cannot both pass).
 */
export async function updateNote(db: Db, userId: string, id: string, patch: NoteInput, opts: { expectedUpdatedAt?: string } = {}): Promise<NoteRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    if (opts.expectedUpdatedAt !== undefined) {
      const [current] = await tx.select({ at: notes.updatedAt }).from(notes).where(and(eq(notes.id, id), eq(notes.userId, userId), live(notes))).for("update");
      if (!current) return null;
      const sent = new Date(opts.expectedUpdatedAt).getTime();
      if (Number.isNaN(sent) || current.at.getTime() !== sent) throw new ConflictError();
    }
    await assertOwnCategory(tx, userId, patch.categoryId);
    const set: Partial<typeof notes.$inferInsert> = { updatedAt: new Date() };
    if (patch.categoryId !== undefined) set.categoryId = patch.categoryId;
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.pinned !== undefined) set.pinned = patch.pinned;
    if (patch.draft !== undefined) set.draft = patch.draft;
    if (patch.blocks !== undefined) set.blocks = patch.blocks;
    if (patch.source !== undefined) set.source = patch.source;
    const [row] = await tx.update(notes).set(set).where(and(eq(notes.id, id), eq(notes.userId, userId), live(notes))).returning();
    return row ? toNote(row) : null;
  });
}

export async function deleteNote(db: Db, userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return withUser(db, userId, async (tx) => {
    const gone = await tx.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, userId))).returning({ id: notes.id });
    return gone.length > 0;
  });
}

export type ImportNote = NoteInput & { localId: string; archivedAt?: string | null; deletedAt?: string | null };

/**
 * Brings notes that exist only in the owner's browser into their account, once: one transaction, at most 100, each with a new uuid.
 * A category that is not this person's becomes "no category". The first one in the list gets the latest "last edited" time, so the
 * list keeps its order. Returns the new id for each local id.
 */
export async function importNotes(db: Db, userId: string, items: ImportNote[]): Promise<{ localId: string; id: string }[]> {
  return withUser(db, userId, async (tx) => {
    const wanted = [...new Set(items.map((i) => i.categoryId).filter((c): c is string => !!c && isUuid(c)))];
    const own = new Set(wanted.length ? (await tx.select({ id: noteCategories.id }).from(noteCategories).where(and(eq(noteCategories.userId, userId), inArray(noteCategories.id, wanted)))).map((c) => c.id) : []);
    const now = Date.now();
    const out: { localId: string; id: string }[] = [];
    let i = 0;
    for (const item of items.slice(0, 100)) {
      const at = new Date(now - i++ * 1000);
      const [row] = await tx
        .insert(notes)
        .values({
          userId,
          categoryId: item.categoryId && own.has(item.categoryId) ? item.categoryId : null,
          title: item.title ?? "",
          pinned: item.pinned ?? false,
          draft: item.draft ?? "",
          blocks: item.blocks ?? [],
          source: item.source ?? "manual",
          archivedAt: item.archivedAt ? new Date(item.archivedAt) : null,
          deletedAt: item.deletedAt ? new Date(item.deletedAt) : null,
          createdAt: at,
          updatedAt: at,
        })
        .returning({ id: notes.id });
      out.push({ localId: item.localId, id: row.id });
    }
    return out;
  });
}
