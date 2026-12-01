import { clearSample, hasSample } from "@/db/repos/sample";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** Whether the person still has sample data in use (the page shows "Xóa dữ liệu mẫu" while it is true): `{ has }`. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ has: await hasSample(dbOrUnavailable(), userId) }));
}

/** "Xóa dữ liệu mẫu": puts away and deletes the sample rows that are still there, and nothing else of theirs. Answers ok even when there were none. */
export function DELETE(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => ({ ok: true, removed: await clearSample(dbOrUnavailable(), userId) }));
}
