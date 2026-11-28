import { deleteTask, updateTask } from "@/db/repos/plans";
import { taskFileKeys } from "@/db/repos/task-files";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";
import { patchTaskBody } from "@/lib/api/task-schemas";
import { removeFilesQuietly } from "@/lib/object-store";

type Ctx = { params: Promise<{ id: string }> };

/** Changes some fields of a task. With `updatedAt` (what the browser last saw) a task that changed since answers 409. */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const { updatedAt, ...patch } = await parseBody(req, patchTaskBody);
    const task = await updateTask(dbOrUnavailable(), userId, id, patch, { expectedUpdatedAt: updatedAt });
    if (!task) throw new ApiError("not_found");
    return { task };
  });
}

/** Deletes a task for good (the "Xóa việc" with Hoàn tác; Lưu trữ has its own delete). 404 when it is not the person's. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const db = dbOrUnavailable();
    const keys = await taskFileKeys(db, userId, { taskIds: [id] }); // the rows go with the task; the files in the bucket go here
    if (!(await deleteTask(db, userId, id))) throw new ApiError("not_found");
    await removeFilesQuietly(keys);
    return { ok: true };
  });
}
