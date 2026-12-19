import { z } from "zod";
import { NotFoundError } from "@/db/errors";
import { createSharesBatch, MAX_BATCH_PEOPLE, MAX_BATCH_SOURCES } from "@/db/repos/shares";
import { getUser } from "@/db/repos/users";
import { dbOrUnavailable } from "@/lib/api/db";
import { isOwnerSession } from "@/lib/auth/require-user";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const batchBody = z.object({
  recipientIds: z.array(z.uuid()).min(1).max(MAX_BATCH_PEOPLE),
  kind: z.enum(["deck", "note"]),
  sourceIds: z.array(z.uuid()).min(1).max(MAX_BATCH_SOURCES),
});

/**
 * Sends several decks or notes to several people at once (a copy for each pair; at most 20 people and 10 documents): `{ sent, failed }`, where `failed` lists the
 * pairs that were not sent with the status the single route would have given (404: the person or the document does not exist, 422: an empty deck or too much text, 429: too many waiting for that person). One
 * request instead of a request for each pair, so it does not use up the rate limit. 429 for the whole call when it would pass the copies allowed in an hour (the owner of the project is not limited).
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const body = await parseBody(req, batchBody);
    const db = dbOrUnavailable();
    const me = await getUser(db, userId);
    if (!me) throw new NotFoundError("user");
    return createSharesBatch(db, userId, body, me.name?.trim() || me.email, !(await isOwnerSession()));
  });
}
