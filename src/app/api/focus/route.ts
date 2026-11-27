import { z } from "zod";
import { listFocus, setFocus } from "@/db/repos/focus";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const body = z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Ngày không hợp lệ." }), minutes: z.number().int().min(0).max(1440) });

/** Minutes of focus per day over the last 60 days. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ entries: await listFocus(dbOrUnavailable(), userId) }));
}

/** Sets the minutes of one day to the total the browser holds (0 removes the day). 404 for a day that is not a real date. */
export function PUT(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    await setFocus(dbOrUnavailable(), userId, await parseBody(req, body));
    return { ok: true };
  });
}
