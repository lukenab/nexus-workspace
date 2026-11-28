import { getTaskFileKey } from "@/db/repos/task-files";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { getObjectStore } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/** A signed address (valid for 5 minutes) to open one of the person's attached files. 404 for a file that is not theirs or is still uploading. */
export function GET(req: Request, { params }: Ctx) {
  return apiRoute(req, {}, async ({ userId }) => {
    const found = await getTaskFileKey(dbOrUnavailable(), userId, parseId((await params).id));
    if (!found || found.status !== "ready") throw new ApiError("not_found");
    return { url: await getObjectStore().presignDownload(found.key, found.name) };
  });
}
