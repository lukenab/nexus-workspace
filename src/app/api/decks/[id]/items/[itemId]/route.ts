import { deleteItem, setItemState, updateItem } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { itemStateBody, patchItemBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string; itemId: string }> };

/** Where one card or question is in the spaced repetition after it was graded: its ease, its interval in days, the day it is due. */
export function PUT(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, itemId } = await params;
    const state = await parseBody(req, itemStateBody);
    if (!(await setItemState(dbOrUnavailable(), userId, parseId(id), parseId(itemId), state))) throw new ApiError("not_found");
    return { ok: true };
  });
}

/** Changes what is written on a card or question (not its place in the schedule). */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, itemId } = await params;
    const item = await updateItem(dbOrUnavailable(), userId, parseId(id), parseId(itemId), await parseBody(req, patchItemBody));
    if (!item) throw new ApiError("not_found");
    return { item };
  });
}

/** Takes a card or question out of the deck. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, itemId } = await params;
    if (!(await deleteItem(dbOrUnavailable(), userId, parseId(id), parseId(itemId)))) throw new ApiError("not_found");
    return { ok: true };
  });
}
