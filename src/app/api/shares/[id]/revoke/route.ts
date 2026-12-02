import { NotFoundError } from "@/db/errors";
import { revokeShares } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** The owner takes back something they sent that nobody has answered yet. 404 when it is not theirs, or was answered already (added, turned down or taken back). */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    if ((await revokeShares(dbOrUnavailable(), userId, [parseId((await params).id)])) === 0) throw new NotFoundError("share");
    return { ok: true };
  });
}
