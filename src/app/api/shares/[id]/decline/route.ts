import { NotFoundError } from "@/db/errors";
import { declineShare } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** The person turns down what was sent to them. 404 when it is not theirs or was answered already. */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    if (!(await declineShare(dbOrUnavailable(), userId, parseId((await params).id)))) throw new NotFoundError("share");
    return { ok: true };
  });
}
