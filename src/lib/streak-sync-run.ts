import { saveStreakRemote } from "@/lib/habits-api";
import { INITIAL_STREAK, type StreakState } from "@/lib/streak";
import { createSyncCore, type Step } from "@/lib/sync-core";
import { useStreak } from "@/stores/streak-store";

/**
 * Keeps the server's copy of the streak in step with the browser's. The streak is one small state that the browser computes (lib/streak.ts),
 * so the whole state is saved when it changes, through the shared engine (lib/sync-core.ts); the last save wins. When the browser comes
 * back to the server it takes the server's streak unless the person changed something here that was not sent yet.
 */

/** What the server was last known to hold (null: nothing, so the browser's streak is sent), and when it was saved. */
let known: StreakState | null = null;
let knownAt: string | null = null;
let adopted = false;
let applying: Promise<void> | null = null;

/** The fields of the streak that are saved, in a fixed order (so two states can be compared as text). */
export const streakOf = (s: StreakState): StreakState => ({
  count: s.count,
  best: s.best,
  lastCountedDay: s.lastCountedDay,
  day: s.day,
  todayTaskIds: [...s.todayTaskIds],
  history: { ...s.history },
  restoreMonth: s.restoreMonth,
  restoreUsed: s.restoreUsed,
  pending: s.pending ? { ...s.pending } : null,
});
const same = (a: StreakState | null, b: StreakState | null) => !!a && !!b && JSON.stringify(streakOf(a)) === JSON.stringify(streakOf(b));

function plan(): Step[] {
  const now = streakOf(useStreak.getState());
  if (same(known, now)) return [];
  let before: StreakState | null = null;
  return [
    {
      apply: () => {
        before = known;
        known = now;
      },
      run: async () => void (knownAt = (await saveStreakRemote(now)).updatedAt),
      rollback: () => void (known = before),
    },
  ];
}

const core = createSyncCore({
  isRemote: () => useStreak.getState().remote,
  subscribe: (onChange) => void useStreak.subscribe((state, prev) => state !== prev && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được chuỗi lên máy chủ. Nexus sẽ thử lại.", conflict: "Chuỗi đã được sửa ở nơi khác." },
});

export const setStreakResyncHandler = core.setResync;
export const pendingStreakRequests = core.pending;
export const hasUnsyncedStreak = core.unsynced;
export const flushStreak = core.flush;
export const startStreakSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetStreakSync() {
  core.reset();
  known = null;
  knownAt = null;
  adopted = false;
  applying = null;
}

const BASE_KEY = "nexus-streak-base";

/** What the server held when this browser last agreed with it, kept in the browser, so after a reload it can tell whether the person changed the streak here. */
function saveBase() {
  const store = useStreak.getState();
  if (!store.syncedFor || !store.remote || !known) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, state: known, updatedAt: knownAt }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): { state: StreakState; updatedAt: string | null } | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; state?: StreakState; updatedAt?: string | null } | null;
    return raw && raw.userId === userId && raw.state ? { state: raw.state, updatedAt: raw.updatedAt ?? null } : null;
  } catch {
    return null;
  }
}

const BACKUP_KEY = "nexus-streak-backup";
/** Before a browser's own streak is set aside for good (somebody who is not the owner starts from the server's), it is kept in this browser. */
function backUp(state: StreakState, syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), state }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

/**
 * Makes the browser agree with the server. The first time as a person: the owner's streak is sent when the server has none yet;
 * for anybody else the browser's own streak is kept aside and the server's is taken (a browser that last synced as somebody else
 * never sends its streak). After that the server's streak is taken, unless the person changed it here and it was not sent yet.
 */
export function applyServerStreak(data: { userId: string; owner: boolean; state: StreakState; updatedAt: string | null }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    if (core.pending() > 0) return;
    const store = useStreak.getState();
    const local = streakOf(store);
    const take = () => {
      known = streakOf(data.state);
      knownAt = data.updatedAt;
      useStreak.getState().replaceFromServer(data.state, data.userId);
    };
    const keepLocal = (base: StreakState | null, at: string | null) => {
      known = base;
      knownAt = at;
      useStreak.setState({ syncedFor: data.userId, remote: true });
    };

    if (store.syncedFor !== data.userId) {
      const foreign = store.syncedFor !== null;
      if (!foreign && data.owner && data.updatedAt === null && !same(local, INITIAL_STREAK)) keepLocal(null, null);
      else {
        if (!same(local, INITIAL_STREAK)) backUp(local, store.syncedFor);
        take();
      }
    } else {
      const base = adopted ? (known ? { state: known, updatedAt: knownAt } : null) : loadBase(data.userId);
      if (base && !same(local, base.state)) keepLocal(base.state, base.updatedAt);
      else take();
    }
    adopted = true;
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
