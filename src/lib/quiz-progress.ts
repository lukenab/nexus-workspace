import { databaseOn } from "@/lib/db-flag";
import { deleteQuizRunRemote, fetchQuizRun, putQuizRunRemote } from "@/lib/quiz-api";
import { SAVED_RUN_MAX_BYTES, type SavedRun } from "@/lib/quiz-save";
import { QUIZ_RUN_PREFIX } from "@/lib/storage";

/**
 * Keeps where the person is in a round of multiple choice, so it can go on later: always in this browser (at once, so closing the tab
 * loses nothing) and, when the app has a database, on the server too (a moment after the last answer), so the round goes on from
 * another device as well. When both have one, the one written last wins. A failure of either is ignored: the other still has it.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const onServer = (deckId: string) => databaseOn() && UUID.test(deckId);
const SEND_AFTER_MS = 1500;

function readLocal(deckId: string): SavedRun | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(QUIZ_RUN_PREFIX + deckId) ?? "null") as SavedRun | null;
    return raw && raw.v === 1 && raw.deckId === deckId && Array.isArray(raw.slots) ? raw : null;
  } catch {
    return null;
  }
}
function writeLocal(saved: SavedRun) {
  try {
    const text = JSON.stringify(saved);
    if (text.length <= 1_500_000) window.localStorage.setItem(QUIZ_RUN_PREFIX + saved.deckId, text);
  } catch {
    /* storage full or blocked: the server's copy (if any) is the one */
  }
}
function removeLocal(deckId: string) {
  try {
    window.localStorage.removeItem(QUIZ_RUN_PREFIX + deckId);
  } catch {
    /* nothing to remove */
  }
}

const waiting = new Map<string, SavedRun>();
let timer: ReturnType<typeof setTimeout> | null = null;

/** Sends what is waiting to the server now (when a round is left, or the page is closed). */
export function flushProgress(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  for (const [deckId, saved] of waiting) {
    waiting.delete(deckId);
    if (JSON.stringify(saved).length <= SAVED_RUN_MAX_BYTES) void putQuizRunRemote(deckId, saved).catch(() => undefined);
  }
}

/** Writes down where the person is: here at once, on the server a moment later (only the last of a quick series of answers is sent). */
export function saveProgress(saved: SavedRun): void {
  writeLocal(saved);
  if (!onServer(saved.deckId)) return;
  waiting.set(saved.deckId, saved);
  if (!timer) timer = setTimeout(flushProgress, SEND_AFTER_MS);
}

/** The round the person left half way on this deck: the newer of this browser's copy and the server's, or null. */
export async function loadProgress(deckId: string): Promise<SavedRun | null> {
  const local = readLocal(deckId);
  if (!onServer(deckId)) return local;
  try {
    const remote = (await fetchQuizRun(deckId))?.state ?? null;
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
export async function clearProgress(deckId: string): Promise<void> {
  waiting.delete(deckId);
  removeLocal(deckId);
  if (onServer(deckId)) await deleteQuizRunRemote(deckId).catch(() => undefined);
}
