import { z } from "zod";
import { createTask, listTasksPage } from "@/db/repos/plans";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { pageQuery, parseBody, parseQuery } from "@/lib/api/schemas";
import { createTaskBody } from "@/lib/api/task-schemas";

const listQuery = pageQuery.extend({ scope: z.enum(["live", "all"]).default("live") });

/** The person's tasks, a page at a time (?limit= up to 100, ?cursor=). `scope=all` also returns the archived and the deleted ones. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const { limit, cursor, scope } = parseQuery(req, listQuery);
    return listTasksPage(dbOrUnavailable(), userId, { limit, cursor, scope });
  });
}

/** Makes a task (201). Subtasks and links to notes come with it. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, ...input } = await parseBody(req, createTaskBody);
    const task = await createTask(dbOrUnavailable(), userId, input, { id });
    return Response.json({ task }, { status: 201 });
  });
}
