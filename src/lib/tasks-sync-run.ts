import { ApiClientError } from "@/lib/api/client";
import { settleNotes } from "@/lib/notes-sync-run";
import { createSyncCore, type Step } from "@/lib/sync-core";
import {
  createTaskRemote,
  deleteTaskRemote,
  fetchAllTasks,
  importTasksRemote,
  lifecycleRemote,
  patchTaskRemote,
  type LifecycleAction,
  type ServerTask,
} from "@/lib/tasks-api";
import { diffTasks, fieldsOf, mergeTasks } from "@/lib/tasks-sync";
import { usePlan } from "@/stores/plan-store";
import { useStreak } from "@/stores/streak-store";
import type { PlanTask } from "@/types/nexus";

/**
 * Keeps the server's copy of the person's tasks in step with the browser's, without touching the many places that change tasks.
 * It works out what differs from what the server was last known to hold (lib/tasks-sync.ts: create, patch only the changed fields,
 * lifecycle, remove) and sends it through the shared engine (lib/sync-core.ts). The server stays the truth.
 */

/** What the server was last known to hold, per task (fields and archive/delete state), and the `updatedAt` it gave. */
const known = new Map<string, PlanTask>();
const versions = new Map<string, string>();
/** The server's list has been adopted in this page load, so `known` is a real base. */
let adopted = false;
let applying: Promise<void> | null = null;

/** The archive and delete times the server will have after one step (it sets them; the browser's own are close enough to compare states). */
function stateAfter(step: LifecycleAction, before: PlanTask, target: PlanTask): Pick<PlanTask, "archivedAt" | "deletedAt"> {
  const stamp = target.deletedAt ?? target.archivedAt ?? new Date().toISOString();
  if (step === "archive") return { archivedAt: target.archivedAt ?? stamp, deletedAt: null };
  if (step === "restore") return { archivedAt: null, deletedAt: null };
  if (step === "delete") return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: target.deletedAt ?? stamp };
  return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: null }; // undo
}

function plan(): Step[] {
  const current = usePlan.getState().tasks;
  const ops = diffTasks(known, current);
  const byId = new Map(current.map((t) => [t.id, t]));
  const steps: Step[] = [];

  for (const task of ops.create) {
    const fields = fieldsOf(task);
    steps.push({
      apply: () => void known.set(task.id, { ...task, archivedAt: null, deletedAt: null }),
      run: async () => void versions.set(task.id, (await createTaskRemote(task.id, fields)).task.updatedAt),
      rollback: () => void known.delete(task.id),
    });
  }
  for (const { id, fields } of ops.patch) {
    let before: PlanTask;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.set(id, { ...before, ...fields });
      },
      run: async () => void versions.set(id, (await patchTaskRemote(id, fields, versions.get(id))).task.updatedAt),
      rollback: () => void known.set(id, before),
    });
  }
  for (const { id, steps: sequence } of ops.lifecycle) {
    const target = byId.get(id)!;
    for (const step of sequence) {
      let before: PlanTask;
      steps.push({
        apply: () => {
          before = known.get(id)!;
          known.set(id, { ...before, ...stateAfter(step, before, target) });
        },
        run: () => lifecycleRemote(id, step).then(() => undefined),
        rollback: () => void known.set(id, before),
      });
    }
  }
  for (const id of ops.remove) {
    let before: PlanTask;
    steps.push({
      apply: () => {
        before = known.get(id)!;
        known.delete(id);
      },
      run: () =>
        deleteTaskRemote(id).then(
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
  isRemote: () => usePlan.getState().remote,
  subscribe: (onChange) => void usePlan.subscribe((state, prev) => state.tasks !== prev.tasks && onChange()),
  plan,
  // links point to notes by id: the notes that were just made or changed reach the server first
  before: settleNotes,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được lên máy chủ. Nexus sẽ thử lại.", conflict: "Việc này đã được sửa ở nơi khác. Đã tải bản mới nhất." },
});

export const setResyncHandler = core.setResync;
export const pendingRequests = core.pending;
export const hasUnsyncedChanges = core.unsynced;
export const flush = core.flush;
/** Waits until what the browser changed in the tasks has reached the server (a file can only be attached to a task the server has). */
export const settleTasks = core.settle;
export const startTaskSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetTaskSync() {
  core.reset();
  known.clear();
  versions.clear();
  adopted = false;
  applying = null;
}

/** A task as the server sent it, without the server's bookkeeping: what the browser keeps. */
function plainTask(s: ServerTask | PlanTask): PlanTask {
  const t: Partial<ServerTask> & PlanTask = { ...s };
  delete t.updatedAt;
  return { ...t, subs: t.subs.map((x) => ({ ...x })), links: [...t.links] };
}

const BASE_KEY = "nexus-plan-base";

/**
 * What the server held when this browser last agreed with it, kept in the browser, so that after a reload or a spell offline the
 * browser can tell what the person changed (see mergeTasks). Not the tasks themselves: the person's list is in the plan store.
 */
function saveBase() {
  const userId = usePlan.getState().syncedFor;
  if (!userId || !usePlan.getState().remote) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId, tasks: [...known.values()].map((t) => plainTask(t)), versions: Object.fromEntries(versions) }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): { tasks: PlanTask[]; versions: Record<string, string> } | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; tasks?: PlanTask[]; versions?: Record<string, string> } | null;
    return raw && raw.userId === userId && Array.isArray(raw.tasks) ? { tasks: raw.tasks.map((t) => ({ ...t, links: t.links ?? [] })), versions: raw.versions ?? {} } : null;
  } catch {
    return null;
  }
}

/** The browser's copy of the server's list becomes `known` (what the server holds), and the person's list becomes `local` (see mergeTasks). */
function adopt(server: ServerTask[], local: PlanTask[], userId: string) {
  const base = new Map(known);
  const plain = server.map((s) => plainTask(s));
  const merged = mergeTasks(base, local, plain);
  known.clear();
  versions.clear();
  for (const s of server) {
    versions.set(s.id, s.updatedAt);
    known.set(s.id, plainTask(s));
  }
  adopted = true;
  usePlan.getState().replaceFromServer(merged, userId);
  saveBase();
  // what the person changed here (offline, or in the first second after loading) goes to the server now, not after the pause
  if (core.unsynced()) core.schedule(0);
}

const BACKUP_KEY = "nexus-plan-backup";
/** Before a browser's own tasks are set aside for good (a person who is not the owner starts empty), they are kept in this browser. */
function backUp(tasks: PlanTask[], syncedFor: string | null) {
  try {
    window.localStorage.setItem(`${BACKUP_KEY}-${syncedFor ?? "unsynced"}`, JSON.stringify({ savedAt: new Date().toISOString(), tasks }));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
}

/**
 * Makes the browser agree with the server. The first time as a person: the owner's tasks that only exist in this browser are sent
 * to the server once, and only when the server has none yet (everybody else starts with what the server has; their old browser copy is kept aside, see backUp); a browser
 * that last synced as somebody else never sends its tasks. After that the two lists are merged (mergeTasks): what the person changed
 * here is kept and sent, what changed elsewhere comes in. Nothing happens while a request is on its way.
 */
export function applyServerTasks(data: { userId: string; owner: boolean; tasks: ServerTask[] }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    const current = usePlan.getState();
    if (core.pending() > 0) return;
    let local = current.tasks;
    let server = data.tasks;

    if (current.syncedFor !== data.userId) {
      const foreign = current.syncedFor !== null;
      const onServer = new Set(server.map((t) => t.id));
      const toSend = local.filter((t) => !onServer.has(t.id));
      known.clear();
      // only into an empty account: when the server already has tasks another browser did the import, and a second one would make every task twice
      if (!foreign && data.owner && toSend.length && server.length === 0) {
        const idMap = new Map<string, string>();
        for (let i = 0; i < toSend.length; i += 500) {
          const chunk = toSend.slice(i, i + 500);
          const sent = await importTasksRemote(chunk.map((t) => ({ localId: t.id, ...fieldsOf(t), archivedAt: t.archivedAt ?? null, deletedAt: t.deletedAt ?? null })));
          for (const m of sent?.tasks ?? []) idMap.set(m.localId, m.id);
        }
        server = await fetchAllTasks();
        local = server.map((s) => plainTask(s));
        // the streak remembers which tasks were done today by id: they have the server's ids now
        if (idMap.size) useStreak.setState((s) => ({ todayTaskIds: s.todayTaskIds.map((id) => idMap.get(id) ?? id) }));
      } else {
        if (local.length) backUp(local, current.syncedFor);
        local = [];
      }
    } else if (!adopted) {
      const base = loadBase(data.userId);
      if (base) {
        for (const t of base.tasks) known.set(t.id, t);
        for (const [id, v] of Object.entries(base.versions)) versions.set(id, v);
      }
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
