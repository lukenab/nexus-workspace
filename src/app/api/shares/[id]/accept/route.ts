import { z } from "zod";
import { NotFoundError } from "@/db/errors";
import { acceptShare } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";
import { copyShareImages, discardCopies } from "@/lib/share-images";

type Ctx = { params: Promise<{ id: string }> };

/** Nothing in the body is also fine: a deck takes nothing, and a note then goes to Hộp thư. */
const acceptBody = z.object({ categoryId: z.uuid().nullable().optional() });

/**
 * The person adds a copy of what was sent to them to their own data: `{ kind, id }` of the new deck or note (and, for a note, `categoryId`: where it went, null for Hộp thư).
 * A note may be put in one of the person's own categories with `{ categoryId }` in the body; one that is not theirs means Hộp thư. 404 when the share is not theirs or was answered already.
 */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const db = dbOrUnavailable();
    const id = parseId((await params).id);
    const body = await parseBody(req, acceptBody);
    // the pictures of a deck are copied into the person's own folder first; if the copy cannot be made after all, the copied files are removed again
    const copies = await copyShareImages(db, userId, id);
    try {
      const made = await acceptShare(db, userId, id, new Date(), copies, body.categoryId ?? null);
      if (!made) throw new NotFoundError("share");
      return made;
    } catch (error) {
      await discardCopies(copies);
      throw error;
    }
  });
}
