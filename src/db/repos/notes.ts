import { and, asc, desc, eq, sql } from "drizzle-orm";
import { NotFoundError } from "@/db/errors";
import { noteCategories, notes } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { live } from "@/db/scope";
import { isUuid, withUser } from "@/db/with-user";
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
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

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
      .orderBy(asc(noteCategories.position), asc(noteCategories.name)),
  );
}

export async function createCategory(db: Db, userId: string, input: { name: string; color?: string }): Promise<CategoryRecord> {
  return withUser(db, userId, async (tx) => {
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${noteCategories.position}), 0) + 1` })
      .from(noteCategories)
      .where(eq(noteCategories.userId, userId));
    const [row] = await tx
      .insert(noteCategories)
      .values({ userId, name: input.name.trim(), ...(input.color ? { color: input.color } : {}), position: Number(next) })
      .returning({ id: noteCategories.id, name: noteCategories.name, color: noteCategories.color, position: noteCategories.position });
    return row;
  });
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

/** null when the note does not exist for this person (answer 404). */
export async function getNote(db: Db, userId: string, id: string): Promise<NoteRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(notes).where(and(eq(notes.id, id), eq(notes.userId, userId), live(notes)));
    return row ? toNote(row) : null;
  });
}

export async function createNote(db: Db, userId: string, input: NoteInput): Promise<NoteRecord> {
  return withUser(db, userId, async (tx) => {
    await assertOwnCategory(tx, userId, input.categoryId);
    const [row] = await tx
      .insert(notes)
      .values({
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
}

/** null when the note is not this person's. */
export async function updateNote(db: Db, userId: string, id: string, patch: NoteInput): Promise<NoteRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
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
