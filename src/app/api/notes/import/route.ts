import { importNotes } from "@/db/repos/notes";
import { dbOrUnavailable } from "@/lib/api/db";
import { importNotesBody } from "@/lib/api/note-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/**
 * Owner only: brings the notes of the owner's browser into their account, once (up to 100 a call, the browser sends several).
 * Everybody else starts with no notes. Answers with the new id for each local id.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { notes } = await parseBody(req, importNotesBody);
    return { notes: await importNotes(dbOrUnavailable(), userId, notes) };
  });
}
