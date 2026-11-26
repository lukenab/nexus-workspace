import { z } from "zod";
import { createHabit, listHabits } from "@/db/repos/habits";
import { dbOrUnavailable } from "@/lib/api/db";
import { createHabitBody } from "@/lib/api/habit-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseQuery } from "@/lib/api/schemas";

const listQuery = z.object({ scope: z.enum(["live", "all"]).default("live") });

/** The person's habits with their whole history. `scope=all` also returns the archived and the deleted ones (the browser needs them for Lưu trữ and Hoàn tác). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const { scope } = parseQuery(req, listQuery);
    return { habits: await listHabits(dbOrUnavailable(), userId, scope === "all" ? { includeArchived: true, includeDeleted: true } : {}) };
  });
}

/** Makes a habit (201), with the uuid the browser chose and the history it already has. An id already used answers 409. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, log, ...input } = await parseBody(req, createHabitBody);
    const habit = await createHabit(dbOrUnavailable(), userId, input, { id, log });
    return Response.json({ habit }, { status: 201 });
  });
}
