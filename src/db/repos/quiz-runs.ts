import { and, eq } from "drizzle-orm";
import { NotFoundError } from "@/db/errors";
import { decks, quizRuns } from "@/db/schema";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";

export type QuizRunRecord = { state: Record<string, unknown>; updatedAt: string };

/** Where the person stopped in a round of multiple choice on this deck, or null when there is none. */
export async function getQuizRun(db: Db, userId: string, deckId: string): Promise<QuizRunRecord | null> {
  if (!isUuid(deckId)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(quizRuns).where(and(eq(quizRuns.userId, userId), eq(quizRuns.deckId, deckId)));
    return row ? { state: row.state, updatedAt: row.updatedAt.toISOString() } : null;
  });
}

/** Keeps where the person is in the round (one for each deck: it replaces the one before). 404 for a deck that is not theirs. */
export async function putQuizRun(db: Db, userId: string, deckId: string, state: Record<string, unknown>): Promise<QuizRunRecord> {
  if (!isUuid(deckId)) throw new NotFoundError("deck");
  return withUser(db, userId, async (tx) => {
    const [deck] = await tx.select({ id: decks.id }).from(decks).where(and(eq(decks.userId, userId), eq(decks.id, deckId)));
    if (!deck) throw new NotFoundError("deck");
    const now = new Date();
    await tx
      .insert(quizRuns)
      .values({ userId, deckId, state, updatedAt: now })
      .onConflictDoUpdate({ target: [quizRuns.userId, quizRuns.deckId], set: { state, updatedAt: now } });
    return { state, updatedAt: now.toISOString() };
  });
}

/** The round is over (or given up): nothing to go on from. */
export async function deleteQuizRun(db: Db, userId: string, deckId: string): Promise<void> {
  if (!isUuid(deckId)) return;
  await withUser(db, userId, async (tx) => {
    await tx.delete(quizRuns).where(and(eq(quizRuns.userId, userId), eq(quizRuns.deckId, deckId)));
  });
}
