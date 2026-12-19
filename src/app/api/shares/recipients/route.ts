import { listContacts, listRecipients, listSentTo } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { isOwnerSession } from "@/lib/auth/require-user";

/**
 * Who the caller can pick to send to. The owner of the project gets everybody who has signed in except themselves, by name (`everyone: true`); anybody else gets the people they sent something to
 * before (`everyone: false`) and finds a new person by their address (POST /api/shares/lookup). Somebody who blocked the caller is not listed.
 * With `?kind=deck|note&title=…` (and `&sourceId=` for the deck or note itself) it also says who already got it (`sent`, each with the time of the last send and what became of it), so the dialog can mark them.
 */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const db = dbOrUnavailable();
    const params = new URL(req.url).searchParams;
    const kind = params.get("kind");
    const asked = kind === "deck" || kind === "note";
    const everyone = await isOwnerSession();
    const [people, sent] = await Promise.all([everyone ? listRecipients(db, userId) : listContacts(db, userId), asked ? listSentTo(db, userId, kind, (params.get("title") ?? "").slice(0, 300), params.get("sourceId") ?? undefined) : []]);
    return { people, sent, everyone };
  });
}
