import { deleteDocument, getDocumentKey, markDocumentReady } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { DOCUMENT_MAX_BYTES, getObjectStore } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/**
 * The browser says the file has been sent. The file is looked for in storage: when it is not there, or is bigger than allowed, the
 * document is removed and the answer is an error; otherwise the document is ready to use with its real size.
 */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const db = dbOrUnavailable();
    const found = await getDocumentKey(db, userId, id);
    if (!found) throw new ApiError("not_found");
    const store = getObjectStore();
    const head = await store.head(found.key);
    if (!head || head.size > DOCUMENT_MAX_BYTES) {
      if (head) await store.remove(found.key);
      await deleteDocument(db, userId, id);
      throw new ApiError("validation", "Không tải được tệp lên. Hãy thử lại.");
    }
    const document = await markDocumentReady(db, userId, id, head.size);
    if (!document) throw new ApiError("not_found");
    return { document };
  });
}
