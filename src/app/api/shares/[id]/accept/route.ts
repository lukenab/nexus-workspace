import { NotFoundError } from "@/db/errors";
import { acceptShare } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";
import { copyShareImages, discardCopies } from "@/lib/share-images";

type Ctx = { params: Promise<{ id: string }> };

/** The person adds a copy of what was sent to them to their own data: `{ kind, id }` of the new deck or note. 404 when it is not theirs or was answered already. */
export function POST(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const db = dbOrUnavailable();
    const id = parseId((await params).id);
    // the pictures of a deck are copied into the person's own folder first; if the copy cannot be made after all, the copied files are removed again
    const copies = await copyShareImages(db, userId, id);
    try {
      const made = await acceptShare(db, userId, id, new Date(), copies);
      if (!made) throw new NotFoundError("share");
      return made;
    } catch (error) {
      await discardCopies(copies);
      throw error;
    }
  });
}
