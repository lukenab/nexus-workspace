import { addFocusSessions, listFocusSessions } from "@/db/repos/focus-sessions";
import { dbOrUnavailable } from "@/lib/api/db";
import { addFocusSessionsBody } from "@/lib/api/focus-session-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** The stretches of focus of the last 120 days (`?days=` up to 400), oldest first. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const days = Number(new URL(req.url).searchParams.get("days") ?? 120);
    return { sessions: await listFocusSessions(dbOrUnavailable(), userId, { days: Number.isFinite(days) ? days : 120 }) };
  });
}

/** Adds stretches of focus (up to 50 at a time). The ones whose id is already there are left alone, so a batch sent twice counts once. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { sessions } = await parseBody(req, addFocusSessionsBody);
    return { added: await addFocusSessions(dbOrUnavailable(), userId, sessions) };
  });
}
