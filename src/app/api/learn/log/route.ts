import { listTally, setTally } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { putTallyBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** What was reviewed over the last 60 days, per day and subject (the numbers of Tiến độ). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ entries: await listTally(dbOrUnavailable(), userId) }));
}

/** Sets what was reviewed on one day for one subject (`subjectId` null = none); `n` 0 removes it. 404 for a subject that is not the person's. */
export function PUT(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    await setTally(dbOrUnavailable(), userId, await parseBody(req, putTallyBody));
    return { ok: true };
  });
}
