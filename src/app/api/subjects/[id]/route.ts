import { z } from "zod";
import { archiveSubject, deleteSubject, renameSubject, setSubjectColor, unarchiveSubject } from "@/db/repos/subjects";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";
import { subjectApiError } from "@/lib/api/subject-errors";

type Ctx = { params: Promise<{ id: string }> };

const patchBody = z
  .object({ name: z.string().max(200).optional(), color: z.string().max(16).optional(), archived: z.boolean().optional() })
  .refine((b) => b.name !== undefined || b.color !== undefined || b.archived !== undefined, { message: "Không có gì để đổi." });

/** Changes a subject: its name, its color, or whether it is archived (any of them in one request; applied in this order). */
export function PATCH(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const body = await parseBody(req, patchBody);
    const db = dbOrUnavailable();
    let subject;
    if (body.name !== undefined) {
      const r = await renameSubject(db, userId, id, body.name);
      if (!r.ok) throw subjectApiError(r.error);
      subject = r.subject;
    }
    if (body.color !== undefined) {
      const r = await setSubjectColor(db, userId, id, body.color);
      if (!r.ok) throw subjectApiError(r.error);
      subject = r.subject;
    }
    if (body.archived !== undefined) {
      const r = body.archived ? await archiveSubject(db, userId, id) : await unarchiveSubject(db, userId, id);
      if (!r.ok) throw subjectApiError(r.error);
      subject = r.subject;
    }
    if (!subject) throw new ApiError("bad_request");
    return { subject };
  });
}

/** Deletes a subject. Refused (409) while anything still uses it; the answer does not depend on what the client believes. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const r = await deleteSubject(dbOrUnavailable(), userId, id);
    if (!r.ok) throw subjectApiError(r.error);
    return { ok: true };
  });
}
