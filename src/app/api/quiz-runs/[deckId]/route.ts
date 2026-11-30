import { deleteQuizRun, getQuizRun, putQuizRun, type RunKind } from "@/db/repos/quiz-runs";
import { InvalidError } from "@/db/errors";
import { dbOrUnavailable } from "@/lib/api/db";
import { savedFlashBody, savedRunBody } from "@/lib/api/quiz-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

type Ctx = { params: Promise<{ deckId: string }> };

/** `?kind=cards` is a round of flashcards; without it, a round of multiple choice. */
const kindOf = (req: Request): RunKind => (new URL(req.url).searchParams.get("kind") === "cards" ? "cards" : "quiz");

/** Where the person stopped in a round of multiple choice on this deck: `{ run: { state, updatedAt } }`, or `{ run: null }`. */
export function GET(req: Request, { params }: Ctx) {
  return apiRoute(req, {}, async ({ userId }) => ({ run: await getQuizRun(dbOrUnavailable(), userId, parseId((await params).deckId), kindOf(req)) }));
}

/** Keeps where the person is in the round, replacing the one before. 404 for a deck that is not theirs. */
export function PUT(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const deckId = parseId((await params).deckId);
    const kind = kindOf(req);
    const { state } = await parseBody(req, kind === "cards" ? savedFlashBody : savedRunBody);
    if (state.deckId !== deckId) throw new InvalidError("state", "Tiến độ không thuộc bộ thẻ này.");
    return { run: await putQuizRun(dbOrUnavailable(), userId, deckId, state, kind) };
  });
}

/** The round is over or given up. Answers ok even when there was none. */
export function DELETE(req: Request, { params }: Ctx) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    await deleteQuizRun(dbOrUnavailable(), userId, parseId((await params).deckId), kindOf(req));
    return { ok: true };
  });
}
