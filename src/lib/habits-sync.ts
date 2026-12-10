import type { HabitFields, ServerHabit } from "@/lib/habits-api";
import { stepOf } from "@/lib/habits";
import { lifecycleSteps } from "@/lib/tasks-sync";
import type { LifecycleAction } from "@/lib/tasks-api";
import type { Habit } from "@/types/habits";

/** The parts of a habit that are saved with a patch. The history (`log`) goes one day at a time. */
export const HABIT_FIELD_KEYS = ["name", "color", "days", "target", "unit", "step"] as const;

export const habitFieldsOf = (h: Habit): HabitFields => ({ name: h.name, color: h.color, days: [...h.days].sort((a, b) => a - b), target: h.target, unit: h.unit, step: stepOf(h) });

/** A habit as the browser keeps it. */
export const habitFromServer = (s: ServerHabit): Habit => ({
  id: s.id,
  name: s.name,
  color: s.color,
  days: [...s.days].sort((a, b) => a - b),
  target: s.target,
  unit: s.unit,
  step: s.step,
  log: { ...s.log },
  archivedAt: s.archivedAt ?? null,
  deletedAt: s.deletedAt ?? null,
});

export type HabitOps = {
  create: Habit[];
  patch: { id: string; fields: Partial<HabitFields> }[];
  /** One day of the history: `value` 0 clears it. */
  logs: { id: string; day: string; value: number }[];
  lifecycle: { id: string; steps: LifecycleAction[] }[];
  remove: string[];
};

/** The days whose value differs between two histories (a day in only one counts as 0 in the other). */
export function changedDays(from: Record<string, number>, to: Record<string, number>): { day: string; value: number }[] {
  const out: { day: string; value: number }[] = [];
  for (const day of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const value = to[day] ?? 0;
    if ((from[day] ?? 0) !== value) out.push({ day, value });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

/** What has to be sent so that the server holds the habits the browser holds now (see diffTasks: the same idea). */
export function diffHabits(known: Map<string, Habit>, current: Habit[]): HabitOps {
  const ops: HabitOps = { create: [], patch: [], logs: [], lifecycle: [], remove: [] };
  const seen = new Set<string>();
  for (const habit of current) {
    seen.add(habit.id);
    const before = known.get(habit.id);
    if (!before) {
      ops.create.push(habit);
      const steps = lifecycleSteps({}, habit);
      if (steps.length) ops.lifecycle.push({ id: habit.id, steps });
      continue;
    }
    const fields: Partial<HabitFields> = {};
    const now = habitFieldsOf(habit);
    const was = habitFieldsOf(before);
    for (const key of HABIT_FIELD_KEYS) if (JSON.stringify(now[key]) !== JSON.stringify(was[key])) (fields as Record<string, unknown>)[key] = now[key];
    if (Object.keys(fields).length) ops.patch.push({ id: habit.id, fields });
    for (const d of changedDays(before.log, habit.log)) ops.logs.push({ id: habit.id, ...d });
    const steps = lifecycleSteps(before, habit);
    if (steps.length) ops.lifecycle.push({ id: habit.id, steps });
  }
  for (const id of known.keys()) if (!seen.has(id)) ops.remove.push(id);
  return ops;
}

export const isEmptyHabitOps = (o: HabitOps) => !o.create.length && !o.patch.length && !o.logs.length && !o.lifecycle.length && !o.remove.length;

/**
 * The browser meets the server again after a while (see mergeTasks, the same idea): field by field, and day by day in the history,
 * what the browser changed since `base` wins and anything else is the server's. A habit the browser removed stays removed, one
 * removed elsewhere is gone, one made offline is kept, one made elsewhere is added. Without a base the server wins.
 */
export function mergeHabits(base: Map<string, Habit>, local: Habit[], server: Habit[]): Habit[] {
  const hasBase = base.size > 0;
  const localById = new Map(local.map((h) => [h.id, h]));
  const out: Habit[] = [];
  for (const s of server) {
    const l = localById.get(s.id);
    const b = base.get(s.id);
    if (!l) {
      if (!b || !hasBase) out.push(s);
      continue;
    }
    if (!b) {
      out.push(s);
      continue;
    }
    const merged: Habit = { ...s, log: { ...s.log } };
    const lf = habitFieldsOf(l);
    const bf = habitFieldsOf(b);
    for (const key of HABIT_FIELD_KEYS) if (JSON.stringify(lf[key]) !== JSON.stringify(bf[key])) (merged as unknown as Record<string, unknown>)[key] = lf[key];
    for (const { day, value } of changedDays(b.log, l.log)) {
      if (value > 0) merged.log[day] = value;
      else delete merged.log[day];
    }
    if (lifecycleSteps(b, l).length) {
      merged.archivedAt = l.archivedAt ?? null;
      merged.deletedAt = l.deletedAt ?? null;
    }
    out.push(merged);
  }
  const onServer = new Set(server.map((h) => h.id));
  for (const l of local) if (!onServer.has(l.id) && !(hasBase && base.has(l.id))) out.push(l);
  return out;
}
