import { aiStatus } from "@/lib/ai/service";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** Whether AI is on, whether the person agreed to send their documents to it, and how many uses are left today. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => aiStatus(dbOrUnavailable(), userId));
}
