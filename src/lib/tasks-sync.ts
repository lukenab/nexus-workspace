import type { LifecycleAction, Fields } from "@/lib/tasks-api";
import type { PlanTask } from "@/types/nexus";

/** The parts of a task that are saved on the server. */
export const FIELD_KEYS = ["title", "subjectId", "status", "prio", "statusKey", "prioKey", "date", "time", "remind", "estimate", "note", "star", "subs", "links", "doneAt"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const fieldsOf = (t: PlanTask): Fields => ({
  title: t.title,
  subjectId: t.subjectId,
  status: t.status,
  prio: t.prio,
  statusKey: t.statusKey ?? null,
  prioKey: t.prioKey ?? null,
  date: t.date,
  time: t.time,
  remind: t.remind ?? null,
  estimate: t.estimate ?? null,
  note: t.note,
  star: t.star,
  doneAt: t.doneAt ?? null,
  subs: t.subs.map((s) => ({ t: s.t, done: s.done })),
  // a set: the server does not keep their order, so they are compared sorted. Only real note ids go: anything else would be refused.
  links: t.links.filter((l) => UUID.test(l)).sort(),
});

type Life = "live" | "archived" | "deleted";
const lifeOf = (t: { archivedAt?: string | null; deletedAt?: string | null }): Life => (t.deletedAt ? "deleted" : t.archivedAt ? "archived" : "live");

/** The calls that take an item from one state to another (a task put away and deleted before the browser got to sync does both). */
const PATH: Record<Life, Record<Life, LifecycleAction[]>> = {
  live: { live: [], archived: ["archive"], deleted: ["archive", "delete"] },
  archived: { live: ["restore"], archived: [], deleted: ["delete"] },
  deleted: { live: ["undo", "restore"], archived: ["undo"], deleted: [] },
};
export const lifecycleSteps = (from: { archivedAt?: string | null; deletedAt?: string | null }, to: { archivedAt?: string | null; deletedAt?: string | null }): LifecycleAction[] => PATH[lifeOf(from)][lifeOf(to)];

export type TaskOps = {
  create: PlanTask[];
  patch: { id: string; fields: Partial<Fields> }[];
  lifecycle: { id: string; steps: LifecycleAction[] }[];
  remove: string[];
};

/**
 * What has to be sent to the server so that it holds what the browser holds now: tasks it does not know (create), fields that
 * changed (patch, only those fields), tasks put away, restored or deleted from Lưu trữ (lifecycle, in steps the server allows),
 * and tasks that are gone (remove). `known` is what the server was last known to have.
 */
export function diffTasks(known: Map<string, PlanTask>, current: PlanTask[]): TaskOps {
  const ops: TaskOps = { create: [], patch: [], lifecycle: [], remove: [] };
  const seen = new Set<string>();
  for (const task of current) {
    seen.add(task.id);
    const before = known.get(task.id);
    if (!before) {
      ops.create.push(task);
      const steps = lifecycleSteps({}, task);
      if (steps.length) ops.lifecycle.push({ id: task.id, steps });
      continue;
    }
    const fields: Partial<Fields> = {};
    const now = fieldsOf(task);
    const was = fieldsOf(before);
    for (const key of FIELD_KEYS) if (JSON.stringify(now[key]) !== JSON.stringify(was[key])) (fields as Record<string, unknown>)[key] = now[key];
    if (Object.keys(fields).length) ops.patch.push({ id: task.id, fields });
    const steps = lifecycleSteps(before, task);
    if (steps.length) ops.lifecycle.push({ id: task.id, steps });
  }
  for (const id of known.keys()) if (!seen.has(id)) ops.remove.push(id);
  return ops;
}

export const isEmptyOps = (o: TaskOps) => !o.create.length && !o.patch.length && !o.lifecycle.length && !o.remove.length;
export const opCount = (o: TaskOps) => o.create.length + o.patch.length + o.lifecycle.reduce((n, l) => n + l.steps.length, 0) + o.remove.length;

/**
 * The browser comes back to the server after a while (a reload, the network was down, edits made in the first second). Three
 * lists meet: `base` (what the server held when the browser last agreed with it), `local` (what the browser holds now) and
 * `server` (what the server holds now). For each task, field by field: what the browser changed since the base wins, anything
 * else is the server's. A task the browser removed stays removed, one the server removed is gone, one only the browser has (made
 * while offline) is kept so it can be created, one only the server has is added.
 * Without a base the server wins (nothing is known about what the browser changed).
 */
export function mergeTasks(base: Map<string, PlanTask>, local: PlanTask[], server: PlanTask[]): PlanTask[] {
  const hasBase = base.size > 0;
  const localById = new Map(local.map((t) => [t.id, t]));
  const out: PlanTask[] = [];
  for (const s of server) {
    const l = localById.get(s.id);
    const b = base.get(s.id);
    if (!l) {
      if (!b) out.push(s); // new on the server
      else if (!hasBase) out.push(s);
      // else: the browser removed it since the base, so it stays removed (and is deleted on the server)
      continue;
    }
    if (!b) {
      out.push(s);
      continue;
    }
    const merged: PlanTask = { ...s };
    const lf = fieldsOf(l);
    const bf = fieldsOf(b);
    for (const key of FIELD_KEYS) if (JSON.stringify(lf[key]) !== JSON.stringify(bf[key])) (merged as unknown as Record<string, unknown>)[key] = lf[key];
    if (lifecycleSteps(b, l).length) {
      merged.archivedAt = l.archivedAt ?? null;
      merged.deletedAt = l.deletedAt ?? null;
    }
    out.push(merged);
  }
  const onServer = new Set(server.map((t) => t.id));
  // only the browser has it: made while offline (kept), or removed by somebody else since the base (dropped)
  for (const l of local) if (!onServer.has(l.id) && !(hasBase && base.has(l.id))) out.push(l);
  return out;
}
