import { archiveItem, deleteItem, restoreItem, undoDelete, type ArchiveResult } from "@/db/repos/archive";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ type: string; id: string; action: string }> };

const ACTIONS: Record<string, (...a: Parameters<typeof archiveItem>) => Promise<ArchiveResult>> = {
  archive: archiveItem,
  restore: restoreItem,
  delete: deleteItem,
  undo: undoDelete,
};

/**
 * Lưu trữ: `/api/archive/<task|note|habit|deck>/<id>/<archive|restore|delete|undo>`. The rules are the server's: only an item in use can
 * be archived, only an archived one restored or deleted, and a delete can be undone for a few seconds only. Anything that does not
 * fit (wrong state, not the person's, unknown kind) is 404.
 */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { type, id: rawId, action } = await params;
    const run = ACTIONS[action];
    if (!run || !["task", "note", "habit", "deck"].includes(type)) throw new ApiError("not_found");
    const result = await run(dbOrUnavailable(), userId, type, parseId(rawId));
    if (!result.ok) throw new ApiError("not_found");
    return { ok: true };
  });
}
