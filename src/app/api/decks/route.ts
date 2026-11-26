import { z } from "zod";
import { createDeck, listDecks } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { createDeckBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseQuery } from "@/lib/api/schemas";

const listQuery = z.object({ scope: z.enum(["live", "all"]).default("live") });

/** The person's decks with their cards or questions. `scope=all` also returns the archived and the deleted ones (the browser needs them for Lưu trữ and Hoàn tác). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const { scope } = parseQuery(req, listQuery);
    return { decks: await listDecks(dbOrUnavailable(), userId, { scope }) };
  });
}

/** Makes a deck (201) with its items, with the uuids the browser chose (an id already used answers 409). */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, ...input } = await parseBody(req, createDeckBody);
    const deck = await createDeck(dbOrUnavailable(), userId, input, { id });
    return Response.json({ deck }, { status: 201 });
  });
}
