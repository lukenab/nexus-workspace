import { setItemStates } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { itemStatesBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

/** Where many items of a deck are in the spaced repetition at once (`ease`, `ivl`, `dueDate`, and `res` when given): one request for what a spread of overdue items or a new pass changes. 404 for a deck that is not the person's. */
export function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { items } = await parseBody(req, itemStatesBody);
    if (!(await setItemStates(dbOrUnavailable(), userId, parseId((await params).id), items))) throw new ApiError("not_found");
    return { ok: true };
  });
}
