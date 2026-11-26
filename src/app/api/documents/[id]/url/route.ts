import { getDocumentKey } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { getObjectStore } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/** A signed address (valid for 5 minutes) to open one of the person's documents. 404 for a document that is not theirs, still uploading or with no file. */
export function GET(req: Request, { params }: Ctx) {
  return apiRoute(req, {}, async ({ userId }) => {
    const found = await getDocumentKey(dbOrUnavailable(), userId, parseId((await params).id));
    if (!found || found.status !== "ready") throw new ApiError("not_found");
    return { url: await getObjectStore().presignDownload(found.key, found.name) };
  });
}
