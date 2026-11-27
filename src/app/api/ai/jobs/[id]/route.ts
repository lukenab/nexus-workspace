import { jobView } from "@/lib/ai/service";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { ApiError } from "@/lib/api/errors";
import { parseId } from "@/lib/api/schemas";

/** How a job is going: queued, running, done (with the cards) or failed (with the words to show). Somebody else's job is "not found". */
export function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return apiRoute(req, {}, async ({ userId }) => {
    const view = await jobView(dbOrUnavailable(), userId, parseId((await ctx.params).id));
    if (!view) throw new ApiError("not_found");
    return { job: view };
  });
}
