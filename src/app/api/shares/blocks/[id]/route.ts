import { NotFoundError } from "@/db/errors";
import { unblock } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Takes a person off the caller's blocked people (`id` is theirs). 404 when they were not blocked. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    if (!(await unblock(dbOrUnavailable(), userId, parseId((await params).id)))) throw new NotFoundError("block");
    return { ok: true };
  });
}
