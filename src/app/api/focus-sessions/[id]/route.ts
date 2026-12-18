import { deleteFocusSession } from "@/db/repos/focus-sessions";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Deletes one stretch of focus (a stopwatch left running by mistake). 404 for one that is not the person's. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    if (!(await deleteFocusSession(dbOrUnavailable(), userId, id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
