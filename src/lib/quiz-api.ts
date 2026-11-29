import { apiFetch } from "@/lib/api/client";
import type { SavedRun } from "@/lib/quiz-save";

/** Where the person stopped in a round of multiple choice on a deck (app/api/quiz-runs/[deckId]). */
export const fetchQuizRun = async (deckId: string) => (await apiFetch<{ run: { state: SavedRun; updatedAt: string } | null }>(`/api/quiz-runs/${deckId}`)).run;
export const putQuizRunRemote = (deckId: string, state: SavedRun) => apiFetch<unknown>(`/api/quiz-runs/${deckId}`, { method: "PUT", body: { state } });
export const deleteQuizRunRemote = (deckId: string) => apiFetch<{ ok: true }>(`/api/quiz-runs/${deckId}`, { method: "DELETE" });
