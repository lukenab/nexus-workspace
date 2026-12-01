import { NotFoundError } from "@/db/errors";
import { acceptShare } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** The person adds a copy of what was sent to them to their own data: `{ kind, id }` of the new deck or note. 404 when it is not theirs or was answered already. */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const made = await acceptShare(dbOrUnavailable(), userId, parseId((await params).id));
    if (!made) throw new NotFoundError("share");
    return made;
  });
}
