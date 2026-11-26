import { deleteDocument } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { getObjectStore } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/** Removes a document and its file. 404 when it is not the person's. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const gone = await deleteDocument(dbOrUnavailable(), userId, parseId((await params).id));
    if (!gone) throw new ApiError("not_found");
    // the row is gone; a file that cannot be removed now is left behind (the bucket's own lifecycle rule clears old leftovers)
    if (gone.key) {
      try {
        await getObjectStore().remove(gone.key);
      } catch {
        /* storage not set up, or busy: the file stays until the lifecycle rule clears it */
      }
    }
    return { ok: true };
  });
}
