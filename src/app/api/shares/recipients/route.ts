import { listRecipients, listSentTo } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/**
 * Who the owner can send to: everybody who has signed in except the owner, by name. Only the owner of the project (403 otherwise).
 * With `?kind=deck|note&title=…` (and `&sourceId=` for the deck or note itself) it also says who already got it (`sent`, each with the time of the last send and what became of it), so the dialog can mark them.
 */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async ({ userId }) => {
    const db = dbOrUnavailable();
    const params = new URL(req.url).searchParams;
    const kind = params.get("kind");
    const asked = kind === "deck" || kind === "note";
    const [people, sent] = await Promise.all([listRecipients(db, userId), asked ? listSentTo(db, userId, kind, (params.get("title") ?? "").slice(0, 300), params.get("sourceId") ?? undefined) : []]);
    return { people, sent };
  });
}
