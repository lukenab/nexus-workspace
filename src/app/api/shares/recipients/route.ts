import { listRecipients } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** Who the owner can send to: everybody who has signed in except the owner, by name. Only the owner of the project (403 otherwise). */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async ({ userId }) => ({ people: await listRecipients(dbOrUnavailable(), userId) }));
}
