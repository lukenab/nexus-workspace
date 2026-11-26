import { deleteNote, updateNote } from "@/db/repos/notes";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { patchNoteBody } from "@/lib/api/note-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Changes some fields of a note. With `updatedAt` (what the browser last saw) a note that changed since answers 409. */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const { updatedAt, ...patch } = await parseBody(req, patchNoteBody);
    const note = await updateNote(dbOrUnavailable(), userId, id, patch, { expectedUpdatedAt: updatedAt });
    if (!note) throw new ApiError("not_found");
    return { note };
  });
}

/** Deletes a note for good (the browser does this when the 24 hours of "Xóa vĩnh viễn" are over). 404 when it is not the person's. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    if (!(await deleteNote(dbOrUnavailable(), userId, id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
