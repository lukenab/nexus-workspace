import { putFocusRemote } from "@/lib/focus-api";
import { diffMinutes, mergeMinutes, minutesFromRows, type Minutes } from "@/lib/focus-sync";
import { createSyncCore, type Step } from "@/lib/sync-core";
import { useFocusLog } from "@/stores/focus-store";

/**
 * Keeps the server's minutes of focus in step with the browser's, through the shared engine (lib/sync-core.ts), the same way as the
 * review numbers of Học tập (lib/learn-sync-run.ts): each changed day is sent as the total the browser holds, and when the browser
 * meets the server again the two are added up (lib/focus-sync.ts). There is no old data to import: the minutes start when this exists.
 */

let known: Minutes = {};
let adopted = false;
let applying: Promise<void> | null = null;

function plan(): Step[] {
  return diffMinutes(known, useFocusLog.getState().minutes).map(({ day, minutes }) => {
    let before: number | undefined;
    return {
      apply: () => {
        before = known[day];
        known = { ...known, [day]: minutes };
      },
      run: async () => void (await putFocusRemote({ day, minutes })),
      rollback: () => {
        const next = { ...known };
        if (before === undefined) delete next[day];
        else next[day] = before;
        known = next;
      },
    };
  });
}

const core = createSyncCore({
  isRemote: () => useFocusLog.getState().remote,
  subscribe: (onChange) => void useFocusLog.subscribe((state, prev) => state.minutes !== prev.minutes && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được thời gian tập trung lên máy chủ. Nexus sẽ thử lại.", conflict: "Thời gian tập trung đã được sửa ở nơi khác." },
});

export const setFocusResyncHandler = core.setResync;
export const pendingFocusRequests = core.pending;
export const hasUnsyncedFocus = core.unsynced;
export const flushFocus = core.flush;
export const startFocusSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetFocusSync() {
  core.reset();
  known = {};
  adopted = false;
  applying = null;
}

const BASE_KEY = "nexus-focus-base";

function saveBase() {
  const store = useFocusLog.getState();
  if (!store.syncedFor || !store.remote) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, minutes: known }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): Minutes | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; minutes?: Minutes } | null;
    return raw && raw.userId === userId && raw.minutes ? raw.minutes : null;
  } catch {
    return null;
  }
}

const BACKUP_KEY = "nexus-focus-backup";
/** Before a browser's own minutes are set aside (they belong to somebody else), they are kept in this browser. */
function backUp(minutes: Minutes, syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), minutes }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

/**
 * Makes the browser agree with the server. The first time as a person the browser's minutes are kept and added to the server's (the
 * minutes are counters), unless they belong to somebody else: then they are kept aside and the server's are taken. After that the two
 * are merged against the copy saved the last time they agreed.
 */
export function applyServerFocus(data: { userId: string; entries: { day: string; minutes: number }[] }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    if (core.pending() > 0) return;
    const store = useFocusLog.getState();
    const server = minutesFromRows(data.entries);
    let local = store.minutes;
    if (store.syncedFor !== data.userId) {
      if (store.syncedFor !== null) {
        if (Object.keys(local).length) backUp(local, store.syncedFor);
        local = {};
        useFocusLog.setState({ carry: 0, openSince: null });
      }
      known = {};
    } else if (!adopted) {
      known = loadBase(data.userId) ?? {};
    }
    const merged = mergeMinutes(known, local, server);
    known = { ...server };
    adopted = true;
    useFocusLog.getState().replaceFromServer(merged, data.userId);
    saveBase();
    if (core.unsynced()) core.schedule(0);
  })();
  applying = run;
  void run.then(
    () => void (applying = null),
    () => void (applying = null),
  );
  return run;
}
