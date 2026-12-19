import { NotFoundError } from "@/db/errors";
import { blockSender } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** The person blocks whoever sent them this: that sender cannot send to them any more, and what they still have waiting for them is turned down. Answers who was blocked. 404 when it was not sent to them. */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const blocked = await blockSender(dbOrUnavailable(), userId, parseId((await params).id));
    if (!blocked) throw new NotFoundError("share");
    return { blocked };
  });
}
