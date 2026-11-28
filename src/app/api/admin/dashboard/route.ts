import { adminSignups, adminUsage } from "@/db/repos/admin";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** The dashboard of the admin page: new accounts per day (30 days) and how much each feature is used. Counts only. Only the owner of the project (403 otherwise). */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async () => {
    const db = dbOrUnavailable();
    const [signups, usage] = await Promise.all([adminSignups(db, 30), adminUsage(db)]);
    return { signups, usage };
  });
}
