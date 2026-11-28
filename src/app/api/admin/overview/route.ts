import { adminPeople, adminStats } from "@/db/repos/admin";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { gmailConfigured } from "@/lib/gmail/env";

/** The admin page: how many people, how many came back lately, and who has the Gmail trial or Spotify. Only the owner of the project (403 otherwise). */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async () => {
    const db = dbOrUnavailable();
    const [stats, people] = await Promise.all([adminStats(db), adminPeople(db)]);
    return { stats, people, gmailOn: gmailConfigured(), ownerEmail: (process.env.OWNER_EMAIL ?? "").trim().toLowerCase() };
  });
}
