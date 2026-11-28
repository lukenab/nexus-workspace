import { z } from "zod";
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from "@/config/feedback";
import { adminDeleteFeedback, adminFeedback, adminUpdateFeedback } from "@/db/repos/feedback";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** The messages people sent with "Feedback Nexus", newest first, with how the owner sorted them. Only the owner of the project (403 otherwise). */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async () => ({ items: await adminFeedback(dbOrUnavailable()) }));
}

const categoryIds = ["", ...FEEDBACK_CATEGORIES.map((c) => c.id)] as [string, ...string[]];
const statusIds = FEEDBACK_STATUSES.map((s) => s.id) as [string, ...string[]];
const changeBody = z
  .object({ id: z.uuid(), category: z.enum(categoryIds).optional(), status: z.enum(statusIds).optional() })
  .refine((b) => b.category !== undefined || b.status !== undefined, { message: "Nothing to change." });

/** Sorts one message (category) and/or says where the owner is with it (status). */
export function PATCH(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async () => {
    const { id, category, status } = await parseBody(req, changeBody);
    if (!(await adminUpdateFeedback(dbOrUnavailable(), id, { category: category as never, status: status as never }))) throw new ApiError("not_found");
    return { ok: true };
  });
}

/** Removes one message. */
export function DELETE(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async () => {
    const { id } = await parseBody(req, z.object({ id: z.uuid() }));
    if (!(await adminDeleteFeedback(dbOrUnavailable(), id))) throw new ApiError("not_found");
    return { ok: true };
  });
}
