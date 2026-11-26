import { deleteHabit, updateHabit } from "@/db/repos/habits";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { patchHabitBody } from "@/lib/api/habit-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Changes some fields of a habit (not its history: that is `PUT /api/habits/:id/logs/:day`). */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const patch = await parseBody(req, patchHabitBody);
    const habit = await updateHabit(dbOrUnavailable(), userId, id, patch);
    if (!habit) throw new ApiError("not_found");
    return { habit };
  });
}

/** Deletes a habit and its history for good (the browser does this when the 24 hours of "Xóa vĩnh viễn" are over). */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    if (!(await deleteHabit(dbOrUnavailable(), userId, id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
