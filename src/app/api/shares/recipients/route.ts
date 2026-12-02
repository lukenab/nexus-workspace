import { listRecipients, listSentTo } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/**
 * Who the owner can send to: everybody who has signed in except the owner, by name. Only the owner of the project (403 otherwise).
 * With `?kind=deck|note&title=…` it also says who already got something with that title (`sent`, each with the time of the last send), so the dialog can mark them.
 */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async ({ userId }) => {
    const db = dbOrUnavailable();
    const params = new URL(req.url).searchParams;
    const kind = params.get("kind");
    const asked = kind === "deck" || kind === "note";
    const [people, sent] = await Promise.all([listRecipients(db, userId), asked ? listSentTo(db, userId, kind, (params.get("title") ?? "").slice(0, 300)) : []]);
    return { people, sent };
  });
}
