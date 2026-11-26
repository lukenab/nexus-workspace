import { importTasks } from "@/db/repos/plans";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { importTasksBody } from "@/lib/api/task-schemas";

/**
 * Owner only: brings the tasks of the owner's browser into their account, once (up to 500). Everybody else starts with an
 * empty list. Answers with the new id for each local id.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { tasks } = await parseBody(req, importTasksBody);
    const items = tasks.map(({ archivedAt, deletedAt, ...t }) => ({ ...t, links: [], archivedAt, deletedAt }));
    return { tasks: await importTasks(dbOrUnavailable(), userId, items) };
  });
}
