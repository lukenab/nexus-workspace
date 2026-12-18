import { ApiClientError } from "@/lib/api/client";
import { deleteFocusSessionRemote, postFocusSessions } from "@/lib/focus-sessions-api";
import { createSyncCore, type Step } from "@/lib/sync-core";
import { useFocusSessions } from "@/stores/focus-sessions-store";
import type { FocusSession } from "@/types/nexus";

/**
 * Sends the stretches of focus of this browser to the server, through the shared engine (lib/sync-core.ts). A session is only ever added or deleted: the ones
 * not sent yet (`unsent`) go in batches of up to 50 (the server counts a batch sent twice once), and the ones deleted here (`unsentDeletes`) one by one. What the
 * server says yes to is taken off the lists; what it could not hear stays and is sent again. `sending` keeps one request from being planned twice.
 */

const sending = new Set<string>();
let refetch: (() => void) | null = null;

function plan(): Step[] {
  const { sessions, unsent, unsentDeletes } = useFocusSessions.getState();
  const steps: Step[] = [];
  const waiting = sessions.filter((s) => unsent.includes(s.id) && !sending.has(s.id));
  for (let i = 0; i < waiting.length; i += 50) {
    const batch: FocusSession[] = waiting.slice(i, i + 50);
    const ids = batch.map((s) => s.id);
    steps.push({
      apply: () => ids.forEach((id) => sending.add(id)),
      run: async () => {
        await postFocusSessions(batch);
        useFocusSessions.getState().markSent(ids);
        ids.forEach((id) => sending.delete(id));
      },
      rollback: () => ids.forEach((id) => sending.delete(id)),
    });
  }
  for (const id of unsentDeletes.filter((x) => !sending.has(x))) {
    steps.push({
      apply: () => void sending.add(id),
      run: async () => {
        try {
          await deleteFocusSessionRemote(id);
        } catch (error) {
          if (!(error instanceof ApiClientError && error.status === 404)) throw error; // already gone is what was wanted
        }
        useFocusSessions.getState().markDeleted([id]);
        sending.delete(id);
      },
      rollback: () => void sending.delete(id),
    });
  }
  return steps;
}

const core = createSyncCore({
  isRemote: () => useFocusSessions.getState().remote,
  subscribe: (onChange) => void useFocusSessions.subscribe((state, prev) => (state.unsent !== prev.unsent || state.unsentDeletes !== prev.unsentDeletes) && onChange()),
  plan,
  // what was just sent is on the server now: take its list again (an answer fetched before the send would not hold it)
  onSettled: () => refetch?.(),
  messages: { offline: "Chưa lưu được thời gian làm việc lên máy chủ. Nexus sẽ thử lại.", conflict: "Thời gian làm việc đã được sửa ở nơi khác." },
});

export const pendingFocusSessionRequests = core.pending;
export function setFocusSessionsResyncHandler(fn: (() => void) | null) {
  refetch = fn;
  core.setResync(fn);
}
export const startFocusSessionsSync = core.start;
export const flushFocusSessions = core.flush;
export const hasUnsyncedFocusSessions = core.unsynced;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetFocusSessionsSync() {
  core.reset();
  sending.clear();
}
