import { imageRoom } from "@/db/repos/item-images";
import { shareImageKeys, type CopiedImage } from "@/db/repos/shares";
import type { Db } from "@/db/types";
import { getObjectStore, ITEM_IMAGE_TYPES, itemImageKey, objectStoreConfigured } from "@/lib/object-store";

const MIME_OF: Record<string, string> = Object.fromEntries(Object.entries(ITEM_IMAGE_TYPES).map(([mime, ext]) => [ext, mime]));
const AT_A_TIME = 6;

/**
 * Before a deck that was sent is accepted: copies the files of its pictures from the sender's folder of the bucket to the recipient's, so the
 * copy owns its pictures and does not depend on the sender keeping theirs. A picture that is gone, or that the recipient has no room for, is left
 * out (the question comes without it). Nothing is copied while the file storage is not set up.
 */
export async function copyShareImages(db: Db, userId: string, shareId: string): Promise<Map<string, CopiedImage>> {
  const out = new Map<string, CopiedImage>();
  if (!objectStoreConfigured()) return out;
  const keys = (await shareImageKeys(db, userId, shareId)).slice(0, await imageRoom(db, userId));
  if (keys.length === 0) return out;
  const store = getObjectStore();
  for (let from = 0; from < keys.length; from += AT_A_TIME) {
    await Promise.all(
      keys.slice(from, from + AT_A_TIME).map(async (key) => {
        try {
          const mime = MIME_OF[key.split(".").pop() ?? ""];
          const head = mime ? await store.head(key) : null;
          if (!mime || !head) return;
          const id = crypto.randomUUID();
          const to = itemImageKey(userId, id, mime);
          await store.copy(key, to);
          out.set(key, { id, key: to, mime, sizeBytes: head.size });
        } catch {
          /* this picture is left out */
        }
      }),
    );
  }
  return out;
}

/** Removes the copies made by `copyShareImages` when the share could not be accepted after all. */
export async function discardCopies(copies: Map<string, CopiedImage>): Promise<void> {
  if (copies.size === 0 || !objectStoreConfigured()) return;
  const store = getObjectStore();
  await Promise.all([...copies.values()].map((c) => store.remove(c.key).catch(() => undefined)));
}
