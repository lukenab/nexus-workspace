import { z } from "zod";
import { createSubject, listSubjects } from "@/db/repos/subjects";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { subjectApiError } from "@/lib/api/subject-errors";

/** The person's subjects (with how many tasks use each), and who they are, so the browser can tell whose data it holds. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ userId, subjects: await listSubjects(dbOrUnavailable(), userId) }));
}

const createBody = z.object({ id: z.string().max(64).optional(), name: z.string().max(200), color: z.string().max(16).optional(), archived: z.boolean().optional() });

/** Makes a subject. The client may send the id it already shows (a uuid) so nothing changes under it when the server answers. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const body = await parseBody(req, createBody);
    const result = await createSubject(dbOrUnavailable(), userId, body.name, { id: body.id, color: body.color, archived: body.archived });
    if (!result.ok) throw subjectApiError(result.error);
    return Response.json({ subject: result.subject }, { status: 201 });
  });
}
