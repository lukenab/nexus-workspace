import { createItemImage } from "@/db/repos/item-images";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { createItemImageBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { getObjectStore, ITEM_IMAGE_MAX_BYTES, ITEM_IMAGE_TYPES, itemImageKey } from "@/lib/object-store";

/**
 * Starts adding the picture of a question: checks the type (WebP, JPEG or PNG) and the size (at most 2 MB), makes the row (status "uploading") and
 * answers with a signed address the browser sends the file to. Then the browser calls `/complete`. 503 while the file storage is not set up.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const body = await parseBody(req, createItemImageBody);
    if (!(body.type in ITEM_IMAGE_TYPES)) throw new ApiError("validation", "Chỉ nhận hình WebP, JPEG hoặc PNG.", { type: "Loại hình này chưa được hỗ trợ." });
    if (body.size > ITEM_IMAGE_MAX_BYTES) throw new ApiError("validation", "Hình quá lớn (tối đa 2 MB).", { size: "Hình quá lớn." });
    const store = getObjectStore();
    const id = body.id ?? crypto.randomUUID();
    const key = itemImageKey(userId, id, body.type);
    const image = await createItemImage(dbOrUnavailable(), userId, { id, mime: body.type, sizeBytes: body.size, storageKey: key });
    const url = await store.presignUpload(key, { contentType: body.type, size: body.size });
    return Response.json({ image: { id: image.id }, upload: { url, method: "PUT", headers: { "Content-Type": body.type } } }, { status: 201 });
  });
}
