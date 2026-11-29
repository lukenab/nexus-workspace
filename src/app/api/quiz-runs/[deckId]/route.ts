import { deleteQuizRun, getQuizRun, putQuizRun } from "@/db/repos/quiz-runs";
import { InvalidError } from "@/db/errors";
import { dbOrUnavailable } from "@/lib/api/db";
import { savedRunBody } from "@/lib/api/quiz-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ deckId: string }> };

/** Where the person stopped in a round of multiple choice on this deck: `{ run: { state, updatedAt } }`, or `{ run: null }`. */
export function GET(req: Request, { params }: Ctx) {
  return apiRoute(req, {}, async ({ userId }) => ({ run: await getQuizRun(dbOrUnavailable(), userId, parseId((await params).deckId)) }));
}

/** Keeps where the person is in the round, replacing the one before. 404 for a deck that is not theirs. */
export function PUT(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const deckId = parseId((await params).deckId);
    const { state } = await parseBody(req, savedRunBody);
    if (state.deckId !== deckId) throw new InvalidError("state", "Tiến độ không thuộc bộ thẻ này.");
    return { run: await putQuizRun(dbOrUnavailable(), userId, deckId, state) };
  });
}

/** The round is over or given up. Answers ok even when there was none. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    await deleteQuizRun(dbOrUnavailable(), userId, parseId((await params).deckId));
    return { ok: true };
  });
}
