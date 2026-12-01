import { and, eq, inArray, sql } from "drizzle-orm";
import { InvalidError, NotFoundError } from "@/db/errors";
import { itemImages } from "@/db/schema";
import type { Db, Tx } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";

/**
 * The pictures of questions: a row for each file kept in the private bucket (see `itemImages` in db/schema.ts). The browser makes the row and
 * sends the file, then tells the server it is there; a question then names the picture by its id. Everything goes through withUser(), so
 * a person only reaches their own pictures.
 */

/** What one person may keep: this many pictures and this many bytes in all (the bucket's free space is shared by everybody). */
export const MAX_ITEM_IMAGES = 500;
export const MAX_ITEM_IMAGE_BYTES_PER_USER = 100 * 1024 * 1024;
const mb = (bytes: number) => `${Math.max(0.1, Math.round(bytes / 104_857.6) / 10)} MB`;

/** A picture still being sent counts toward the limit for an hour, so an upload that was abandoned does not block the person. */
const counted = sql`(${itemImages.status} = 'ready' or ${itemImages.createdAt} > now() - interval '1 hour')`;

export type ItemImageRecord = { id: string; key: string; mime: string; status: "uploading" | "ready"; sizeBytes: number };
const toRecord = (r: typeof itemImages.$inferSelect): ItemImageRecord => ({ id: r.id, key: r.storageKey, mime: r.mime, status: r.status === "ready" ? "ready" : "uploading", sizeBytes: Number(r.sizeBytes) });

async function usage(tx: Tx, userId: string) {
  const [row] = await tx
    .select({ count: sql<number>`count(*)::int`, bytes: sql<number>`coalesce(sum(${itemImages.sizeBytes}), 0)::bigint` })
    .from(itemImages)
    .where(and(eq(itemImages.userId, userId), counted));
  return { count: Number(row.count), bytes: Number(row.bytes) };
}

/** How many more pictures the person may add (a share copies at most this many). */
export async function imageRoom(db: Db, userId: string): Promise<number> {
  return withUser(db, userId, async (tx) => Math.max(0, MAX_ITEM_IMAGES - (await usage(tx, userId)).count));
}

/** The row of a picture about to be sent (status "uploading"). InvalidError when the person has too many already. */
export async function createItemImage(db: Db, userId: string, input: { id: string; mime: string; sizeBytes: number; storageKey: string }): Promise<ItemImageRecord> {
  if (!isUuid(input.id)) throw new NotFoundError("id");
  return withUser(db, userId, async (tx) => {
    const used = await usage(tx, userId);
    if (used.count >= MAX_ITEM_IMAGES) throw new InvalidError("size", `Bạn đã có ${MAX_ITEM_IMAGES} hình, là mức tối đa. Hãy bỏ bớt hình ở các câu hỏi rồi thử lại.`);
    if (used.bytes + input.sizeBytes > MAX_ITEM_IMAGE_BYTES_PER_USER) throw new InvalidError("size", `Không đủ chỗ: bạn đã dùng ${mb(used.bytes)} trên ${mb(MAX_ITEM_IMAGE_BYTES_PER_USER)} cho hình.`);
    const [row] = await tx.insert(itemImages).values({ id: input.id, userId, storageKey: input.storageKey, mime: input.mime, sizeBytes: input.sizeBytes }).returning();
    return toRecord(row);
  });
}

/** One of the person's pictures (null when it is not theirs). */
export async function getItemImage(db: Db, userId: string, id: string): Promise<ItemImageRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(itemImages).where(and(eq(itemImages.id, id), eq(itemImages.userId, userId)));
    return row ? toRecord(row) : null;
  });
}

/** The file is in the bucket (the route looked): the picture can be used, with its real size. null when it is not the person's. */
export async function markItemImageReady(db: Db, userId: string, id: string, sizeBytes: number): Promise<ItemImageRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.update(itemImages).set({ status: "ready", sizeBytes }).where(and(eq(itemImages.id, id), eq(itemImages.userId, userId))).returning();
    return row ? toRecord(row) : null;
  });
}

/** Removes the row of a picture that never arrived (nothing uses it yet) and returns its key. null when it is not the person's, or an item already uses it. */
export async function discardItemImage(db: Db, userId: string, id: string): Promise<{ key: string } | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const res = await tx.execute(
      sql`delete from item_images i where i.id = ${id}::uuid and i.user_id = ${userId}::uuid and not exists (select 1 from deck_items d where d.user_id = i.user_id and d.image_id = i.id) returning i.storage_key as key`,
    );
    const row = res.rows[0] as { key: string } | undefined;
    return row ? { key: row.key } : null;
  });
}

/** The storage keys of the pictures given that are ready and the person's, by id (the others are left out). */
export async function readyImageKeys(db: Db, userId: string, ids: string[]): Promise<Map<string, string>> {
  const list = [...new Set(ids.filter(isUuid))];
  if (list.length === 0) return new Map();
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select({ id: itemImages.id, key: itemImages.storageKey }).from(itemImages).where(and(eq(itemImages.userId, userId), eq(itemImages.status, "ready"), inArray(itemImages.id, list)));
    return new Map(rows.map((r) => [r.id, r.key]));
  });
}

/** Inside a transaction: every picture named must be a ready picture of this person, or the item cannot name it. */
export async function assertOwnImages(tx: Tx, userId: string, ids: (string | null | undefined)[]): Promise<void> {
  const list = [...new Set(ids.filter((x): x is string => typeof x === "string" && x !== ""))];
  if (list.length === 0) return;
  if (!list.every(isUuid)) throw new InvalidError("img", "Hình không hợp lệ.");
  const rows = await tx.select({ id: itemImages.id }).from(itemImages).where(and(eq(itemImages.userId, userId), eq(itemImages.status, "ready"), inArray(itemImages.id, list)));
  if (rows.length !== list.length) throw new InvalidError("img", "Hình này không còn hoặc chưa tải lên xong. Hãy thêm lại hình.");
}

/** For the daily cron: removes the pictures that nothing uses any more and returns their keys (before this the files are still in the bucket). */
export async function sweepItemImages(db: Db, olderThanHours = 48): Promise<string[]> {
  const res = await db.execute(sql`select file_key from nexus_sweep_item_images(make_interval(hours => ${Math.max(1, Math.floor(olderThanHours))}))`);
  return (res.rows as { file_key: string }[]).map((r) => r.file_key);
}
