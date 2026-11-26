import { importDecks } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { importDecksBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** Owner only: brings the decks of the owner's browser into their account, once, with their items and their schedule (up to 50 a call). */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { decks } = await parseBody(req, importDecksBody);
    return { decks: await importDecks(dbOrUnavailable(), userId, decks) };
  });
}
