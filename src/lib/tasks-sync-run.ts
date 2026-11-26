import { ApiClientError } from "@/lib/api/client";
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
import { diffTasks, fieldsOf, isEmptyOps, mergeTasks } from "@/lib/tasks-sync";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { PlanTask } from "@/types/nexus";

/**
 * Keeps the server's copy of the person's tasks in step with the browser's, without touching the many places that change tasks.
 * It watches the task list, works out what differs from what the server was last known to hold (lib/tasks-sync.ts: create, patch
 * only the changed fields, lifecycle, remove) a moment after the last change (so typing is sent once, not per letter), and sends
 * it one request after another. The server stays the truth: if it refuses something, the person is told why and the server's
 * version comes back.
 */

const DEBOUNCE_MS = 600;
const RETRY_NETWORK_MS = 15_000;
const RETRY_429_MS = 2_000;

/** What the server was last known to hold, per task (fields and archive/delete state), and the `updatedAt` it gave. */
const known = new Map<string, PlanTask>();
const versions = new Map<string, string>();

let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();
let inflight = 0;
let started = false;
let informed = false;
/** The server's list has been adopted in this page load, so `known` is a real base. */
let adopted = false;
let resyncHandler: (() => void) | null = null;

/** The hook gives a way to fetch the server's list again (used after a refusal). */
export const setResyncHandler = (fn: (() => void) | null) => void (resyncHandler = fn);
export const pendingRequests = () => inflight;
export const hasUnsyncedChanges = () => !isEmptyOps(diffTasks(known, usePlan.getState().tasks));

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetTaskSync() {
  clearTimeout(timer);
  known.clear();
  versions.clear();
  chain = Promise.resolve();
  inflight = 0;
  informed = false;
  adopted = false;
  applying = null;
}

const schedule = (ms = DEBOUNCE_MS) => {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
};

/** Starts watching the task list (once). Changes are sent only while the store says the server has been reached. */
export function startTaskSync() {
  if (started || typeof document === "undefined") return;
  started = true;
  usePlan.subscribe((state, prev) => {
    if (state.remote && state.tasks !== prev.tasks) schedule();
  });
  // leaving the page: send what is waiting now, not after the delay
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && usePlan.getState().remote) void flush();
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A request, tried again (twice) when the server says "too fast". */
async function withRetry(run: () => Promise<void>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 429 && attempt < 2) {
        await sleep(RETRY_429_MS);
        continue;
      }
      throw error;
    }
  }
}

function fail(error: unknown, rollback: () => void) {
  const notify = useUi.getState().notify;
  if (error instanceof ApiClientError && (error.status === 0 || error.status >= 500)) {
    // The server could not be reached (or broke): keep the change, it is sent again later.
    rollback();
    if (!informed) notify("Chưa lưu được lên máy chủ. Nexus sẽ thử lại.");
    informed = true;
    schedule(RETRY_NETWORK_MS);
    return;
  }
  const message = error instanceof ApiClientError ? (error.status === 409 && error.code === "conflict" ? "Việc này đã được sửa ở nơi khác. Đã tải bản mới nhất." : error.message) : "Không lưu được thay đổi.";
  notify(message);
  resyncHandler?.();
}

function enqueue(run: () => Promise<void>, rollback: () => void) {
  inflight++;
  chain = chain
    .then(() => withRetry(run))
    .then(() => void (informed = false))
    .catch((error: unknown) => fail(error, rollback))
    .finally(() => {
      inflight--;
      if (inflight === 0) saveBase();
    });
}

/** Sends what differs between the browser and the server now. */
export async function flush(): Promise<void> {
  if (!usePlan.getState().remote) return;
  const current = usePlan.getState().tasks;
  const ops = diffTasks(known, current);
  if (isEmptyOps(ops)) return;
  const byId = new Map(current.map((t) => [t.id, t]));

  for (const task of ops.create) {
    const fields = fieldsOf(task);
    known.set(task.id, { ...task, archivedAt: null, deletedAt: null });
    enqueue(
      async () => void versions.set(task.id, (await createTaskRemote(task.id, fields)).task.updatedAt),
      () => void known.delete(task.id),
    );
  }
  for (const { id, fields } of ops.patch) {
    const before = known.get(id)!;
    known.set(id, { ...before, ...fields });
    enqueue(
      async () => void versions.set(id, (await patchTaskRemote(id, fields, versions.get(id))).task.updatedAt),
      () => void known.set(id, before),
    );
  }
  for (const { id, steps } of ops.lifecycle) {
    const target = byId.get(id)!;
    for (const step of steps) {
      const before = known.get(id)!;
      known.set(id, { ...before, ...stateAfter(step, before, target) });
      enqueue(
        () => lifecycleRemote(id, step).then(() => undefined),
        () => void known.set(id, before),
      );
    }
  }
  for (const id of ops.remove) {
    const before = known.get(id)!;
    known.delete(id);
    enqueue(
      () =>
        deleteTaskRemote(id).then(
          () => undefined,
          (e: unknown) => {
            if (e instanceof ApiClientError && e.status === 404) return; // already gone: that is what was wanted
            throw e;
          },
        ),
      () => void known.set(id, before),
    );
  }
}

/** The archive and delete times the server will have after one step (they are set by the server; the browser's own are close enough to compare states). */
function stateAfter(step: LifecycleAction, before: PlanTask, target: PlanTask): Pick<PlanTask, "archivedAt" | "deletedAt"> {
  const stamp = target.deletedAt ?? target.archivedAt ?? new Date().toISOString();
  if (step === "archive") return { archivedAt: target.archivedAt ?? stamp, deletedAt: null };
  if (step === "restore") return { archivedAt: null, deletedAt: null };
  if (step === "delete") return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: target.deletedAt ?? stamp };
  return { archivedAt: before.archivedAt ?? target.archivedAt ?? stamp, deletedAt: null }; // undo
}

/** A task as the server sent it, without the server's bookkeeping: what the browser keeps (its notes links are its own). */
function plainTask(s: ServerTask | PlanTask, links: string[] = []): PlanTask {
  const t: Partial<ServerTask> & PlanTask = { ...s };
  delete t.updatedAt;
  return { ...t, links };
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
    return raw && raw.userId === userId && Array.isArray(raw.tasks) ? { tasks: raw.tasks.map((t) => ({ ...t, links: [] })), versions: raw.versions ?? {} } : null;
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
  if (hasUnsyncedChanges()) schedule(0);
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

let applying: Promise<void> | null = null;

/**
 * Makes the browser agree with the server. The first time as a person: the owner's tasks that only exist in this browser are sent
 * to the server once (everybody else starts with what the server has; their old browser copy is kept aside, see backUp); a browser
 * that last synced as somebody else never sends its tasks. After that the two lists are merged (mergeTasks): what the person changed
 * here is kept and sent, what changed elsewhere comes in. Nothing happens while a request is on its way.
 */
export function applyServerTasks(data: { userId: string; owner: boolean; tasks: ServerTask[] }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    const plan = usePlan.getState();
    if (inflight > 0) return;
    let local = plan.tasks;
    let server = data.tasks;

    if (plan.syncedFor !== data.userId) {
      const foreign = plan.syncedFor !== null;
      const onServer = new Set(server.map((t) => t.id));
      const toSend = local.filter((t) => !onServer.has(t.id));
      known.clear();
      if (!foreign && data.owner && toSend.length) {
        const links = new Map(local.map((t) => [t.id, t.links]));
        for (let i = 0; i < toSend.length; i += 500) {
          const chunk = toSend.slice(i, i + 500);
          const sent = await importTasksRemote(chunk.map((t) => ({ localId: t.id, ...fieldsOf(t), archivedAt: t.archivedAt ?? null, deletedAt: t.deletedAt ?? null })));
          for (const m of sent.tasks) links.set(m.id, links.get(m.localId) ?? []);
        }
        server = await fetchAllTasks();
        local = server.map((s) => plainTask(s, links.get(s.id) ?? []));
      } else {
        if (local.length) backUp(local, plan.syncedFor);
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
