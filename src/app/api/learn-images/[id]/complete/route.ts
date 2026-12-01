import { discardItemImage, getItemImage, markItemImageReady } from "@/db/repos/item-images";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { getObjectStore, ITEM_IMAGE_MAX_BYTES } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/** The browser says the picture has been sent. The file is looked for in storage: when it is not there, or is bigger than allowed, the picture is removed and the answer is an error. */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const db = dbOrUnavailable();
    const found = await getItemImage(db, userId, id);
    if (!found) throw new ApiError("not_found");
    const store = getObjectStore();
    const head = await store.head(found.key);
    if (!head || head.size > ITEM_IMAGE_MAX_BYTES) {
      if (head) await store.remove(found.key);
      await discardItemImage(db, userId, id);
      throw new ApiError("validation", "Không tải được hình lên. Hãy thử lại.");
    }
    const image = await markItemImageReady(db, userId, id, head.size);
    if (!image) throw new ApiError("not_found");
    return { image: { id: image.id } };
  });
}
