import { z } from "zod";

const iso = z.string().max(40).refine((v) => !Number.isNaN(Date.parse(v)), { message: "Thời gian không hợp lệ." });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Ngày không hợp lệ." });

/** The fields of a habit the browser may send. `days` are 0 = T2 … 6 = CN, at least one, no repeats. */
export const habitFields = {
  name: z.string().max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, { message: "Màu không hợp lệ." }),
  days: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .refine((d) => new Set(d).size === d.length, { message: "Ngày bị lặp." }),
  target: z.number().int().min(0).max(99),
  unit: z.string().max(12),
  /** How much one tap adds, in `unit`; `target` counts the steps. */
  step: z.number().int().min(1).max(10_000),
};

/** Day → value of what was recorded (a tick is 1). At most about ten years. */
export const logField = z.record(day, z.number().int().min(1).max(1000)).refine((l) => Object.keys(l).length <= 3700, { message: "Quá nhiều ngày." });

export const createHabitBody = z.object({
  id: z.uuid().optional(),
  name: habitFields.name.default(""),
  color: habitFields.color.default("#1f6f78"),
  days: habitFields.days.default([0, 1, 2, 3, 4, 5, 6]),
  target: habitFields.target.default(0),
  unit: habitFields.unit.default(""),
  step: habitFields.step.default(1),
  log: logField.default({}),
});

export const patchHabitBody = z
  .object({
    name: habitFields.name.optional(),
    color: habitFields.color.optional(),
    days: habitFields.days.optional(),
    target: habitFields.target.optional(),
    unit: habitFields.unit.optional(),
    step: habitFields.step.optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Không có gì để đổi." });

/** 0 clears the day. */
export const logBody = z.object({ value: z.number().int().min(0).max(1000) });

export const importHabitsBody = z.object({
  habits: z
    .array(z.object({ localId: z.string().max(80), ...habitFields, step: habitFields.step.default(1), log: logField, archivedAt: iso.nullable().optional(), deletedAt: iso.nullable().optional() }))
    .max(100),
});

const mark = z.enum(["done", "restored", "miss"]);
/** The shared daily streak, as the browser computes it (lib/streak.ts). */
export const streakBody = z.object({
  count: z.number().int().min(0).max(100_000),
  best: z.number().int().min(0).max(100_000),
  lastCountedDay: z.union([z.literal(""), day]),
  day: z.union([z.literal(""), day]),
  todayTaskIds: z.array(z.string().max(80)).max(500),
  history: z.record(day, mark).refine((h) => Object.keys(h).length <= 400, { message: "Quá nhiều ngày." }),
  restoreMonth: z.string().max(7),
  restoreUsed: z.number().int().min(0).max(100),
  pending: z.object({ k: z.number().int().min(0).max(1000), prev: z.number().int().min(0).max(100_000), since: day }).nullable(),
});
