import { OPTION_NAME_MAX, OPTIONS_MAX } from "@/config/plan-options";
import { PRIORITY_LABEL, STATUS_LABEL } from "@/config/plan";
import type { PlanPriority, PlanStatus } from "@/types/nexus";
import type { OptionColor, PlanOptionsDoc, PrioOption, StatusGroup, StatusOption } from "@/types/plan-options";

/**
 * Statuses and priorities. Three of each are built in and always there (they have the ids "todo", "doing", "done" and "high", "mid",
 * "low", and their own colors in globals.css); the person can add more. A task keeps its built-in `status` (what it counts as: a
 * finished task is ticked and leaves "Chưa xong") and, when it uses a status the person made, that status's id in `statusKey`.
 */

export type OptionView = {
  id: string;
  name: string;
  /** Set for an option the person made; the built-in ones are colored by the stylesheet. */
  color?: OptionColor;
  builtIn: boolean;
  /** Statuses only: what it counts as. */
  group?: StatusGroup;
};

export const BUILT_IN_STATUS: OptionView[] = (["todo", "doing", "done"] as PlanStatus[]).map((id) => ({ id, name: STATUS_LABEL[id], builtIn: true, group: id }));
export const BUILT_IN_PRIO: OptionView[] = (["high", "mid", "low"] as PlanPriority[]).map((id) => ({ id, name: PRIORITY_LABEL[id], builtIn: true }));

const GROUPS: StatusGroup[] = ["todo", "doing", "done"];

/** Every status in the order of the list: the built-in one of each group, then the ones the person made for it. */
export function statusOptions(custom: StatusOption[]): OptionView[] {
  return GROUPS.flatMap((g) => [BUILT_IN_STATUS.find((o) => o.id === g)!, ...custom.filter((o) => o.group === g).map((o) => ({ id: o.id, name: o.name, color: o.color, builtIn: false, group: o.group }))]);
}

/** Every priority: the three built-in ones, then the ones the person made. */
export const prioOptions = (custom: PrioOption[]): OptionView[] => [...BUILT_IN_PRIO, ...custom.map((o) => ({ id: o.id, name: o.name, color: o.color, builtIn: false }))];

/** The status a task shows: the one it points to when it still exists and still matches the task's group, else the built-in one of its group. */
export function statusOf(task: { status: PlanStatus; statusKey?: string | null }, custom: StatusOption[]): OptionView {
  const own = task.statusKey ? custom.find((o) => o.id === task.statusKey && o.group === task.status) : undefined;
  return own ? { id: own.id, name: own.name, color: own.color, builtIn: false, group: own.group } : BUILT_IN_STATUS.find((o) => o.id === task.status)!;
}

/** The priority a task shows (see statusOf). */
export function prioOf(task: { prio: PlanPriority; prioKey?: string | null }, custom: PrioOption[]): OptionView {
  const own = task.prioKey ? custom.find((o) => o.id === task.prioKey) : undefined;
  return own ? { id: own.id, name: own.name, color: own.color, builtIn: false } : BUILT_IN_PRIO.find((o) => o.id === task.prio)!;
}

export const normalizeOptionName = (raw: string) => raw.trim().replace(/\s+/g, " ");

export type OptionNameCheck = { ok: true; name: string } | { ok: false; error: "empty" | "tooLong" | "duplicate" | "tooMany" };

/** The rules of a name: not empty, at most 30 characters, not the same (ignoring case) as a built-in one or another of the field, and not too many options. */
export function checkOptionName(raw: string, taken: { id: string; name: string }[], exceptId?: string, count = taken.length): OptionNameCheck {
  const name = normalizeOptionName(raw);
  if (!name) return { ok: false, error: "empty" };
  if (name.length > OPTION_NAME_MAX) return { ok: false, error: "tooLong" };
  const same = (a: string, b: string) => a.toLocaleLowerCase("vi") === b.toLocaleLowerCase("vi");
  if (taken.some((o) => o.id !== exceptId && same(o.name, name))) return { ok: false, error: "duplicate" };
  if (!exceptId && count - BUILT_IN_STATUS.length >= OPTIONS_MAX) return { ok: false, error: "tooMany" };
  return { ok: true, name };
}

/** The color a new option gets: the next one in turn, skipping the neutral ones. */
export const COLOR_ROTATION: OptionColor[] = ["blue", "green", "purple", "orange", "pink", "yellow", "red", "brown"];
export const nextOptionColor = (existing: number): OptionColor => COLOR_ROTATION[existing % COLOR_ROTATION.length];

export const sameOptions = (a: PlanOptionsDoc, b: PlanOptionsDoc) => JSON.stringify(a) === JSON.stringify(b);
