import { z } from "zod";
import { NotFoundError } from "@/db/errors";
import { createShare, listIncoming, listOutgoing } from "@/db/repos/shares";
import { getUser } from "@/db/repos/users";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const sendBody = z.object({ recipientId: z.uuid(), kind: z.enum(["deck", "note"]), sourceId: z.uuid() });

/** What was sent to the caller and waits for an answer (`incoming`), and what the caller sent with what became of it (`outgoing`, empty for anybody but the owner; the latest 30, or `?limit=` up to 300). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const db = dbOrUnavailable();
    const asked = Number(new URL(req.url).searchParams.get("limit"));
    const [incoming, outgoing] = await Promise.all([listIncoming(db, userId), listOutgoing(db, userId, Number.isFinite(asked) && asked > 0 ? asked : undefined)]);
    return { incoming, outgoing };
  });
}

/** The owner of the project sends a copy of one of their decks or notes to another person (201). 404 for a recipient or a source that does not exist, 422 for oneself or an empty deck. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const body = await parseBody(req, sendBody);
    const db = dbOrUnavailable();
    const me = await getUser(db, userId);
    if (!me) throw new NotFoundError("user");
    const share = await createShare(db, userId, body, me.name?.trim() || me.email);
    return Response.json({ share }, { status: 201 });
  });
}
