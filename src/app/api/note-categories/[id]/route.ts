import { deleteCategory, updateCategory } from "@/db/repos/notes";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { patchCategoryBody } from "@/lib/api/note-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Renames and/or recolors a category. 422 for a name that is empty, too long, "Hộp thư" or already taken; 404 when it is not the person's. */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const category = await updateCategory(dbOrUnavailable(), userId, id, await parseBody(req, patchCategoryBody));
    if (!category) throw new ApiError("not_found");
    return { category };
  });
}

/** Deletes a category; its notes stay and show in Hộp thư (no category). 404 when it is not the person's. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    if (!(await deleteCategory(dbOrUnavailable(), userId, id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
