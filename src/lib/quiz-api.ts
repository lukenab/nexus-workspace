import { apiFetch } from "@/lib/api/client";
import type { SavedFlash } from "@/lib/flash-save";
import type { SavedRun } from "@/lib/quiz-save";

/** What kind of round: multiple choice ("quiz") or flashcards ("cards"). */
export type RunKind = "quiz" | "cards";
type StateOf<K extends RunKind> = K extends "cards" ? SavedFlash : SavedRun;

const path = (deckId: string, kind: RunKind) => `/api/quiz-runs/${deckId}${kind === "cards" ? "?kind=cards" : ""}`;

/** Where the person stopped in a round on a deck (app/api/quiz-runs/[deckId]). */
export const fetchQuizRun = async <K extends RunKind>(deckId: string, kind: K) => (await apiFetch<{ run: { state: StateOf<K>; updatedAt: string } | null }>(path(deckId, kind))).run;
export const putQuizRunRemote = (deckId: string, kind: RunKind, state: SavedRun | SavedFlash) => apiFetch<unknown>(path(deckId, kind), { method: "PUT", body: { state } });
export const deleteQuizRunRemote = (deckId: string, kind: RunKind) => apiFetch<{ ok: true }>(path(deckId, kind), { method: "DELETE" });
