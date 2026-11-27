import { ApiClientError } from "@/lib/api/client";
import {
  createHabitRemote,
  deleteHabitRemote,
  fetchAllHabits,
  importHabitsRemote,
  lifecycleHabitRemote,
  patchHabitRemote,
  setLogRemote,
  type ServerHabit,
} from "@/lib/habits-api";
import { diffHabits, habitFieldsOf, habitFromServer, mergeHabits } from "@/lib/habits-sync";
import { chunkBySize, createSyncCore, type Step } from "@/lib/sync-core";
import type { LifecycleAction } from "@/lib/tasks-api";
import { useHabits } from "@/stores/habits-store";
import { useStreak } from "@/stores/streak-store";
import type { Habit } from "@/types/habits";

/**
 * Keeps the server's copy of the person's habits in step with the browser's, through the shared engine (lib/sync-core.ts), the same
 * way as the tasks and the notes (lib/tasks-sync-run.ts). The history of a habit goes one day at a time, so ticking a day is one small
 * request and two browsers ticking different days never get in each other's way (there is no version check on habits).
 */

/** What the server was last known to hold, per habit. */
const known = new Map<string, Habit>();
let adopted = false;
let applying: Promise<void> | null = null;

const copy = (h: Habit): Habit => ({ ...h, days: [...h.days], log: { ...h.log } });

/** The archive and delete times the server will have after one step (it sets them; the browser's own are close enough to compare states). */
function stateAfter(step: LifecycleAction, before: Habit, target: Habit): Pick<Habit, "archivedAt" | "deletedAt"> {
  const stamp = target.deletedAt ?? target.archivedAt ?? new Date().toISOString();
  if (step === "archive") return { archivedAt: target.archivedAt ?? stamp, deletedAt: null };
  if (step === "restore") return { archivedAt: null, deletedAt: null };
  if (step === "delete") return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: target.deletedAt ?? stamp };
  return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: null }; // undo
}

function plan(): Step[] {
  const current = useHabits.getState().habits;
  const ops = diffHabits(known, current);
  const byId = new Map(current.map((h) => [h.id, h]));
  const steps: Step[] = [];

  for (const habit of ops.create) {
    const fields = habitFieldsOf(habit);
    const log = { ...habit.log };
    steps.push({
      apply: () => void known.set(habit.id, { ...copy(habit), archivedAt: null, deletedAt: null }),
      run: async () => void (await createHabitRemote(habit.id, fields, log)),
      rollback: () => void known.delete(habit.id),
    });
  }
  for (const { id, fields } of ops.patch) {
    let before: Habit;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.set(id, { ...before, ...fields });
      },
      run: async () => void (await patchHabitRemote(id, fields)),
      rollback: () => void known.set(id, before),
    });
  }
  for (const { id, day, value } of ops.logs) {
    let before: Habit;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        const log = { ...before.log };
        if (value > 0) log[day] = value;
        else delete log[day];
        known.set(id, { ...before, log });
      },
      run: async () => void (await setLogRemote(id, day, value)),
      rollback: () => void known.set(id, before),
    });
  }
  for (const { id, steps: sequence } of ops.lifecycle) {
    const target = byId.get(id)!;
    for (const step of sequence) {
      let before: Habit;
      steps.push({
        apply: () => {
          before = known.get(id)!;
          known.set(id, { ...before, ...stateAfter(step, before, target) });
        },
        run: () => lifecycleHabitRemote(id, step).then(() => undefined),
        rollback: () => void known.set(id, before),
      });
    }
  }
  for (const id of ops.remove) {
    let before: Habit;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.delete(id);
      },
      run: () =>
        deleteHabitRemote(id).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      rollback: () => void known.set(id, before),
    });
  }
  return steps;
}

const core = createSyncCore({
  isRemote: () => useHabits.getState().remote,
  subscribe: (onChange) => void useHabits.subscribe((state, prev) => state.habits !== prev.habits && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được thói quen lên máy chủ. Nexus sẽ thử lại.", conflict: "Thói quen này đã được sửa ở nơi khác. Đã tải bản mới nhất." },
});

export const setHabitsResyncHandler = core.setResync;
export const pendingHabitRequests = core.pending;
export const hasUnsyncedHabits = core.unsynced;
export const flushHabits = core.flush;
export const startHabitSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetHabitSync() {
  core.reset();
  known.clear();
  adopted = false;
  applying = null;
}

const BASE_KEY = "nexus-habits-base";

/** What the server held when this browser last agreed with it, kept in the browser (see mergeHabits). Written when no request is on its way. */
function saveBase() {
  const store = useHabits.getState();
  if (!store.syncedFor || !store.remote) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, habits: [...known.values()] }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): Habit[] | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; habits?: Habit[] } | null;
    return raw && raw.userId === userId && Array.isArray(raw.habits) ? raw.habits : null;
  } catch {
    return null;
  }
}

/** The server's list becomes `known`, and the merge of it with the person's own becomes what the screens show (see mergeHabits). */
function adopt(server: ServerHabit[], local: Habit[], userId: string) {
  const fromServer = server.map(habitFromServer);
  const merged = mergeHabits(new Map(known), local, fromServer);
  known.clear();
  for (const h of fromServer) known.set(h.id, copy(h));
  adopted = true;
  useHabits.getState().replaceFromServer(merged, userId);
  saveBase();
  // what the person changed here (offline, or in the first second after loading) goes to the server now, not after the pause
  if (core.unsynced()) core.schedule(0);
}

const BACKUP_KEY = "nexus-habits-backup";
/** Before a browser's own habits are set aside for good (a person who is not the owner starts empty), they are kept in this browser. */
function backUp(habits: Habit[], syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), habits }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

/**
 * Makes the browser agree with the server. The first time as a person: the owner's habits that only exist in this browser are sent
 * once with their history (everybody else starts with what the server has; their old browser copy is kept aside, see backUp); a
 * browser that last synced as somebody else never sends its habits. After that the two lists are merged (mergeHabits). The streak
 * remembers a finished habit as `habit:<id>`: those ids are re-pointed at the server's here.
 */
export function applyServerHabits(data: { userId: string; owner: boolean; habits: ServerHabit[] }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    const current = useHabits.getState();
    if (core.pending() > 0) return;
    let local = current.habits;
    let server = data.habits;

    if (current.syncedFor !== data.userId) {
      const foreign = current.syncedFor !== null;
      const onServer = new Set(server.map((h) => h.id));
      const toSend = local.filter((h) => !onServer.has(h.id));
      known.clear();
      // only into an empty account: when the server already has habits another browser did the import, and a second one would make every habit twice
      if (!foreign && data.owner && toSend.length && server.length === 0) {
        const idMap = new Map<string, string>();
        const items = toSend.map((h) => ({ localId: h.id, ...habitFieldsOf(h), log: { ...h.log }, archivedAt: h.archivedAt ?? null, deletedAt: h.deletedAt ?? null }));
        for (const chunk of chunkBySize(items, 100, 150_000)) for (const m of (await importHabitsRemote(chunk))?.habits ?? []) idMap.set(m.localId, m.id);
        server = await fetchAllHabits();
        local = server.map(habitFromServer);
        if (idMap.size) useStreak.setState((s) => ({ todayTaskIds: s.todayTaskIds.map((id) => (id.startsWith("habit:") ? `habit:${idMap.get(id.slice(6)) ?? id.slice(6)}` : id)) }));
      } else {
        if (local.length) backUp(local, current.syncedFor);
        local = [];
      }
    } else if (!adopted) {
      const base = loadBase(data.userId);
      if (base) for (const h of base) known.set(h.id, h);
    }
    adopt(server, local, data.userId);
  })();
  applying = run;
  void run.then(
    () => void (applying = null),
    () => void (applying = null),
  );
  return run;
}
