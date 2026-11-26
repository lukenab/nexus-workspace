import { deleteDeck, updateDeck } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { patchDeckBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Changes some fields of a deck (its title, its subject, when it was last studied). The items go one at a time: `PUT /api/decks/:id/items/:itemId`. */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const patch = await parseBody(req, patchDeckBody);
    const deck = await updateDeck(dbOrUnavailable(), userId, id, patch);
    if (!deck) throw new ApiError("not_found");
    return { deck };
  });
}

/** Deletes a deck and its items for good (the browser does this when the 24 hours of "Xóa vĩnh viễn" are over). */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    if (!(await deleteDeck(dbOrUnavailable(), userId, id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
