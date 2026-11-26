import { setHabitLog } from "@/db/repos/habits";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { logBody } from "@/lib/api/habit-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ id: string; day: string }> };

/** Records what was done on one day (any day, also an old one); `value` 0 clears it. 404 for a habit that is not the person's or a day that is not a real date. */
export function PUT(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id: rawId, day } = await params;
    const { value } = await parseBody(req, logBody);
    if (!(await setHabitLog(dbOrUnavailable(), userId, parseId(rawId), day, value))) throw new ApiError("not_found");
    return { ok: true };
  });
}
