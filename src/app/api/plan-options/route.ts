import { getPlanOptions, savePlanOptions } from "@/db/repos/settings";
import { dbOrUnavailable } from "@/lib/api/db";
import { planOptionsBody } from "@/lib/api/plan-options-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** The statuses and priorities the person added to the built-in ones (the built-in ones are not listed). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ options: await getPlanOptions(dbOrUnavailable(), userId) }));
}

/** Saves them as a whole. 422 for a name that is empty, too long, repeated, or the same as a built-in one, or a color or group that does not exist. */
export function PUT(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => ({ options: await savePlanOptions(dbOrUnavailable(), userId, await parseBody(req, planOptionsBody)) }));
}
