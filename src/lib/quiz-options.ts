import { STORAGE_KEYS } from "@/lib/storage";
import type { QuizMode } from "@/lib/quiz-run";

/** What the person chose the last time for a round of multiple choice (kept in this browser). */
export type QuizOptions = {
  mode: QuizMode;
  /** Put the questions in a random order. */
  shuffle: boolean;
  /** Only the cards that were answered wrongly or hard before. */
  hardOnly: boolean;
  /** Ask the other way round: the definition is the question and the terms are the options (decks of cards only). */
  reverse: boolean;
};

/** What a round is made of, for the line under its title: every card, the ones due, the hard ones, or the ones answered wrongly in the round before. */
export type QuizScope = "all" | "due" | "hard" | "wrong";
export const quizScope = (o: { review: boolean; hardOnly: boolean; retry?: boolean }): QuizScope => (o.retry ? "wrong" : o.hardOnly ? "hard" : o.review ? "due" : "all");

export const DEFAULT_QUIZ_OPTIONS: QuizOptions = { mode: "spaced", shuffle: false, hardOnly: false, reverse: false };

export function readQuizOptions(): QuizOptions {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.quizOptions) ?? "null") as Partial<QuizOptions> | null;
    return {
      mode: raw?.mode === "quick" ? "quick" : "spaced",
      shuffle: raw?.shuffle === true,
      hardOnly: raw?.hardOnly === true,
      reverse: raw?.reverse === true,
    };
  } catch {
    return DEFAULT_QUIZ_OPTIONS;
  }
}

export function writeQuizOptions(options: QuizOptions) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.quizOptions, JSON.stringify(options));
  } catch {
    /* storage blocked: the choice is simply not remembered */
  }
}
