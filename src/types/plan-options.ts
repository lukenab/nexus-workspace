/** The colors an option of Trạng thái or Ưu tiên can have (config/plan-options.ts has their names and shades). */
export type OptionColor = "default" | "gray" | "brown" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink" | "red";

/** What a status counts as: not started, in progress, or finished (a finished task is ticked, leaves "Chưa xong" and counts for the streak). */
export type StatusGroup = "todo" | "doing" | "done";

/** A status the person made. The built-in three (todo, doing, done) are not stored: they are always there. */
export type StatusOption = { id: string; name: string; color: OptionColor; group: StatusGroup };
/** A priority the person made. The built-in three (high, mid, low) are not stored. */
export type PrioOption = { id: string; name: string; color: OptionColor };

/** What is saved for a person: the options they added to each field. */
export type PlanOptionsDoc = { status: StatusOption[]; prio: PrioOption[] };

export const EMPTY_PLAN_OPTIONS: PlanOptionsDoc = { status: [], prio: [] };
