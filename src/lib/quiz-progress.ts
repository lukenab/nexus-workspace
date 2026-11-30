import { databaseOn } from "@/lib/db-flag";
import type { SavedFlash } from "@/lib/flash-save";
import { deleteQuizRunRemote, fetchQuizRun, putQuizRunRemote, type RunKind } from "@/lib/quiz-api";
import { SAVED_RUN_MAX_BYTES, type SavedRun } from "@/lib/quiz-save";
import { FLASH_RUN_PREFIX, QUIZ_RUN_PREFIX } from "@/lib/storage";

/**
 * Keeps where the person is in a round of multiple choice ("quiz") or of flashcards ("cards"), so it can go on later: always in this
 * browser (at once, so closing the tab loses nothing) and, when the app has a database, on the server too (a moment after the last
 * answer), so the round goes on from another device as well. When both have one, the one written last wins. A failure of either is
 * ignored: the other still has it.
 */

type StateOf<K extends RunKind> = K extends "cards" ? SavedFlash : SavedRun;
type Saved = SavedRun | SavedFlash;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const onServer = (deckId: string) => databaseOn() && UUID.test(deckId);
const SEND_AFTER_MS = 1500;
const prefixOf = (kind: RunKind) => (kind === "cards" ? FLASH_RUN_PREFIX : QUIZ_RUN_PREFIX);
const kindOfSaved = (saved: Saved): RunKind => ("kind" in saved && saved.kind === "cards" ? "cards" : "quiz");

function readLocal<K extends RunKind>(deckId: string, kind: K): StateOf<K> | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(prefixOf(kind) + deckId) ?? "null") as Saved | null;
    const shaped = kind === "cards" ? raw && "queue" in raw && Array.isArray(raw.queue) : raw && "slots" in raw && Array.isArray(raw.slots);
    return raw && raw.v === 1 && raw.deckId === deckId && shaped ? (raw as StateOf<K>) : null;
  } catch {
    return null;
  }
}
function writeLocal(saved: Saved) {
  try {
    const text = JSON.stringify(saved);
    if (text.length <= 1_500_000) window.localStorage.setItem(prefixOf(kindOfSaved(saved)) + saved.deckId, text);
  } catch {
    /* storage full or blocked: the server's copy (if any) is the one */
  }
}
function removeLocal(deckId: string, kind: RunKind) {
  try {
    window.localStorage.removeItem(prefixOf(kind) + deckId);
  } catch {
    /* nothing to remove */
  }
}

const waiting = new Map<string, Saved>();
let timer: ReturnType<typeof setTimeout> | null = null;
const waitKey = (kind: RunKind, deckId: string) => `${kind}:${deckId}`;

/** Sends what is waiting to the server now (when a round is left, or the page is closed). */
export function flushProgress(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  for (const [key, saved] of waiting) {
    waiting.delete(key);
    if (JSON.stringify(saved).length <= SAVED_RUN_MAX_BYTES) void putQuizRunRemote(saved.deckId, kindOfSaved(saved), saved).catch(() => undefined);
  }
}

/** Writes down where the person is: here at once, on the server a moment later (only the last of a quick series of answers is sent). */
export function saveProgress(saved: Saved): void {
  writeLocal(saved);
  if (!onServer(saved.deckId)) return;
  waiting.set(waitKey(kindOfSaved(saved), saved.deckId), saved);
  if (!timer) timer = setTimeout(flushProgress, SEND_AFTER_MS);
}

/** The round the person left half way on this deck: the newer of this browser's copy and the server's, or null. */
export async function loadProgress(deckId: string, kind?: "quiz"): Promise<SavedRun | null>;
export async function loadProgress(deckId: string, kind: "cards"): Promise<SavedFlash | null>;
export async function loadProgress(deckId: string, kind: RunKind = "quiz"): Promise<Saved | null> {
  const local = readLocal(deckId, kind);
  if (!onServer(deckId)) return local;
  try {
    const remote = (await fetchQuizRun(deckId, kind))?.state ?? null;
    if (remote && (!local || remote.savedAt > local.savedAt)) {
      writeLocal(remote);
      return remote;
    }
  } catch {
    /* the server cannot be reached: this browser's copy */
  }
  return local;
}

/** The round is over or given up: forget it, here and on the server. */
export async function clearProgress(deckId: string, kind: RunKind = "quiz"): Promise<void> {
  waiting.delete(waitKey(kind, deckId));
  removeLocal(deckId, kind);
  if (onServer(deckId)) await deleteQuizRunRemote(deckId, kind).catch(() => undefined);
}
