import { z } from "zod";

const date = z.string().refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), { message: "Ngày không hợp lệ." });
const time = z.string().regex(/^(?:|(?:[01]\d|2[0-3]):[0-5]\d)$/, { message: "Giờ không hợp lệ." });
const iso = z.string().max(40).refine((v) => !Number.isNaN(Date.parse(v)), { message: "Thời gian không hợp lệ." });
const sub = z.object({ t: z.string().max(300), done: z.boolean() });

/** The fields of a task the browser may send. Ranges match what the screens allow and what the database stores. */
export const taskFields = {
  title: z.string().max(300),
  subjectId: z.uuid().nullable(),
  status: z.enum(["todo", "doing", "done"]),
  prio: z.enum(["high", "mid", "low"]),
  /** The id of a status or priority the person made (see types/plan-options.ts), or null for the built-in one. */
  statusKey: z.uuid().nullable(),
  prioKey: z.uuid().nullable(),
  date,
  time,
  /** Minutes before the time of the task (0 = at the time, 1440 = a day before), -1 = no reminder for this task, null = the person's default. */
  remind: z.number().int().min(-1).max(10_080).nullable(),
  /** Minutes the person expects the task to take (up to 240 hours), null = not said. */
  estimate: z.number().int().min(1).max(14_400).nullable(),
  note: z.string().max(20_000),
  star: z.boolean(),
  subs: z.array(sub).max(100),
  /** Ids of linked notes (uuids): the links of a task to notes, kept on the server as one row each. */
  links: z.array(z.uuid()).max(200),
  /** When the task became Xong. Optional on a new task or a change: the server then sets it from `status`. */
  doneAt: iso.nullable(),
};

/** A new task: whatever is missing gets the default of "+ Việc mới". The client may send the uuid it already shows. */
export const createTaskBody = z.object({
  id: z.uuid().optional(),
  title: taskFields.title.default(""),
  subjectId: taskFields.subjectId.default(null),
  status: taskFields.status.default("todo"),
  prio: taskFields.prio.default("mid"),
  statusKey: taskFields.statusKey.default(null),
  prioKey: taskFields.prioKey.default(null),
  date: taskFields.date.default(""),
  time: taskFields.time.default(""),
  remind: taskFields.remind.default(null),
  estimate: taskFields.estimate.default(null),
  note: taskFields.note.default(""),
  star: taskFields.star.default(false),
  subs: taskFields.subs.default([]),
  links: taskFields.links.default([]),
  doneAt: taskFields.doneAt.optional(),
});

/** A change: any of the fields (subs replaces the whole list), and the `updatedAt` the browser last saw, to catch two tabs editing. */
export const patchTaskBody = z
  .object({ ...Object.fromEntries(Object.entries(taskFields).map(([k, v]) => [k, v.optional()])), updatedAt: z.string().max(40).optional() } as {
    [K in keyof typeof taskFields]: z.ZodOptional<(typeof taskFields)[K]>;
  } & { updatedAt: z.ZodOptional<z.ZodString> })
  .refine((b) => Object.keys(b).some((k) => k !== "updatedAt" && (b as Record<string, unknown>)[k] !== undefined), { message: "Không có gì để đổi." });

export const importTasksBody = z.object({
  tasks: z
    .array(z.object({ localId: z.string().max(80), ...taskFields, links: taskFields.links.default([]), statusKey: taskFields.statusKey.default(null), prioKey: taskFields.prioKey.default(null), remind: taskFields.remind.default(null), estimate: taskFields.estimate.default(null), doneAt: taskFields.doneAt.optional(), archivedAt: iso.nullable().optional(), deletedAt: iso.nullable().optional() }))
    .max(500),
});
