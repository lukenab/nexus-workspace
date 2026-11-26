import { z } from "zod";
import { createNote, listNotesPage } from "@/db/repos/notes";
import { dbOrUnavailable } from "@/lib/api/db";
import { createNoteBody } from "@/lib/api/note-schemas";
import { apiRoute } from "@/lib/api/route";
import { pageQuery, parseBody, parseQuery } from "@/lib/api/schemas";

const listQuery = pageQuery.extend({ scope: z.enum(["live", "all"]).default("live") });

/** The person's notes, a page at a time (?limit= up to 100, ?cursor=). `scope=all` also returns the archived and the deleted ones. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const { limit, cursor, scope } = parseQuery(req, listQuery);
    return listNotesPage(dbOrUnavailable(), userId, { limit, cursor, scope });
  });
}

/** Makes a note (201). The browser may send the uuid it already shows; an id already used answers 409. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, ...input } = await parseBody(req, createNoteBody);
    const note = await createNote(dbOrUnavailable(), userId, input, { id });
    return Response.json({ note }, { status: 201 });
  });
}
