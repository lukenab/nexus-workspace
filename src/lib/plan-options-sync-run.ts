import { savePlanOptionsRemote } from "@/lib/plan-options-api";
import { sameOptions } from "@/lib/plan-options";
import { createSyncCore, type Step } from "@/lib/sync-core";
import { usePlanOptions } from "@/stores/plan-options-store";
import type { PlanOptionsDoc } from "@/types/plan-options";

/**
 * Keeps the server's copy of the statuses and priorities the person added in step with the browser's, through the shared engine
 * (lib/sync-core.ts). They are one small document, so the whole of it is saved when it changes (the last save wins), the same way as
 * the streak (lib/streak-sync-run.ts). When the browser comes back to the server it takes the server's unless the person changed
 * something here that was not sent yet.
 */

/** What the server was last known to hold (null: nothing, so the browser's options are sent). */
let known: PlanOptionsDoc | null = null;
let adopted = false;
let applying: Promise<void> | null = null;

/** The saved part of the store, in a fixed shape (so two can be compared as text). */
export const optionsOf = (s: { status: PlanOptionsDoc["status"]; prio: PlanOptionsDoc["prio"] }): PlanOptionsDoc => ({
  status: s.status.map((o) => ({ id: o.id, name: o.name, color: o.color, group: o.group })),
  prio: s.prio.map((o) => ({ id: o.id, name: o.name, color: o.color })),
});
const isEmpty = (d: PlanOptionsDoc) => d.status.length === 0 && d.prio.length === 0;
const same = (a: PlanOptionsDoc | null, b: PlanOptionsDoc | null) => !!a && !!b && sameOptions(a, b);

function plan(): Step[] {
  const now = optionsOf(usePlanOptions.getState());
  if (same(known, now)) return [];
  let before: PlanOptionsDoc | null = null;
  return [
    {
      apply: () => {
        before = known;
        known = now;
      },
      run: async () => void (await savePlanOptionsRemote(now)),
      rollback: () => void (known = before),
    },
  ];
}

const core = createSyncCore({
  isRemote: () => usePlanOptions.getState().remote,
  subscribe: (onChange) => void usePlanOptions.subscribe((state, prev) => (state.status !== prev.status || state.prio !== prev.prio) && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được tùy chọn lên máy chủ. Nexus sẽ thử lại.", conflict: "Tùy chọn đã được sửa ở nơi khác." },
});

export const setPlanOptionsResyncHandler = core.setResync;
export const pendingPlanOptionRequests = core.pending;
export const hasUnsyncedPlanOptions = core.unsynced;
export const flushPlanOptions = core.flush;
export const startPlanOptionsSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetPlanOptionsSync() {
  core.reset();
  known = null;
  adopted = false;
  applying = null;
}

const BASE_KEY = "nexus-plan-options-base";

/** What the server held when this browser last agreed with it, kept in the browser, so after a reload it can tell whether the person changed the options here. */
function saveBase() {
  const store = usePlanOptions.getState();
  if (!store.syncedFor || !store.remote || !known) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, doc: known }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): PlanOptionsDoc | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; doc?: PlanOptionsDoc } | null;
    return raw && raw.userId === userId && raw.doc ? raw.doc : null;
  } catch {
    return null;
  }
}

const BACKUP_KEY = "nexus-plan-options-backup";
/** Before a browser's own options are set aside (they belong to somebody else, or the server already has others), they are kept in this browser. */
function backUp(doc: PlanOptionsDoc, syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), doc }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

/**
 * Makes the browser agree with the server. The first time as a person: the browser's options are sent when the server has none yet
 * (and they are not somebody else's); otherwise they are kept aside and the server's are taken. After that the server's are taken,
 * unless the person changed them here and it was not sent yet.
 */
export function applyServerPlanOptions(data: { userId: string; options: PlanOptionsDoc }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    if (core.pending() > 0) return;
    const store = usePlanOptions.getState();
    const local = optionsOf(store);
    const server = optionsOf(data.options);
    const take = () => {
      known = server;
      usePlanOptions.getState().replaceFromServer(server, data.userId);
    };
    const keepLocal = (base: PlanOptionsDoc | null) => {
      known = base;
      usePlanOptions.setState({ syncedFor: data.userId, remote: true });
    };

    if (store.syncedFor !== data.userId) {
      const foreign = store.syncedFor !== null;
      if (!foreign && isEmpty(server) && !isEmpty(local)) keepLocal(null);
      else {
        if (!isEmpty(local) && !same(local, server)) backUp(local, store.syncedFor);
        take();
      }
    } else {
      const base = adopted ? known : loadBase(data.userId);
      if (base && !same(local, base)) keepLocal(base);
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
