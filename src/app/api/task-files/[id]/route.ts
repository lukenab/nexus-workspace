import { deleteTaskFile } from "@/db/repos/task-files";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { removeFilesQuietly } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/** Removes an attached file and its file in storage. 404 when it is not the person's. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const gone = await deleteTaskFile(dbOrUnavailable(), userId, parseId((await params).id));
    if (!gone) throw new ApiError("not_found");
    await removeFilesQuietly([gone.key]);
    return { ok: true };
  });
}
