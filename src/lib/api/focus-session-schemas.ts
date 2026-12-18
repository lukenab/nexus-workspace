import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Ngày không hợp lệ." }).refine((d) => new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d, { message: "Ngày không hợp lệ." });

/** One stretch of focus as the browser sends it (the id is made there). At most 4 hours: longer is a timer somebody forgot. */
export const focusSessionBody = z.object({
  id: z.string().uuid(),
  taskId: z.string().uuid().nullable(),
  title: z.string().max(200).default(""),
  subjectId: z.string().uuid().nullable().default(null),
  kind: z.enum(["pomodoro", "manual"]),
  startedAt: z.string().datetime({ offset: true }),
  seconds: z.number().int().min(1).max(14_400),
  day,
});

export const addFocusSessionsBody = z.object({ sessions: z.array(focusSessionBody).min(1).max(50) });
