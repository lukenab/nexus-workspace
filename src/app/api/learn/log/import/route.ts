import { setTally } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { importTallyBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** Owner only: brings the review numbers of the owner's browser into their account, once. A subject that is not theirs is skipped. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { entries } = await parseBody(req, importTallyBody);
    const db = dbOrUnavailable();
    let saved = 0;
    for (const e of entries) {
      try {
        await setTally(db, userId, e);
        saved++;
      } catch {
        /* a subject that is not theirs, or numbers that do not fit: that day is left out */
      }
    }
    return { saved };
  });
}
