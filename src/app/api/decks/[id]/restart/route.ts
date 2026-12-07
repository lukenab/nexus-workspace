import { restartResults } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseId } from "@/lib/api/schemas";

/** "Bắt đầu lại": a new pass through the deck, so every item is "not done yet" for the bar of its row (`last_result` goes to 0; the schedule is not touched). */
export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    if (!(await restartResults(dbOrUnavailable(), userId, parseId((await params).id)))) throw new ApiError("not_found");
    return { ok: true };
  });
}
