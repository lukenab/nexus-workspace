import { z } from "zod";
import { adminDeleteFeedback, adminFeedback } from "@/db/repos/feedback";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** The messages people sent with "Feedback Nexus", newest first. Only the owner of the project (403 otherwise). */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async () => ({ items: await adminFeedback(dbOrUnavailable()) }));
}

/** Removes one message. */
export function DELETE(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async () => {
    const { id } = await parseBody(req, z.object({ id: z.uuid() }));
    if (!(await adminDeleteFeedback(dbOrUnavailable(), id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
