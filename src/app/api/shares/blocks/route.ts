import { listBlocked } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** The people the caller blocked (the latest first), for the list in Cài đặt. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ blocks: await listBlocked(dbOrUnavailable(), userId) }));
}
