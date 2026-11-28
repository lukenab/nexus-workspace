import { adminPeople, adminStats } from "@/db/repos/admin";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { signupMode } from "@/lib/auth/sign-in-policy";
import { gmailConfigured } from "@/lib/gmail/env";

/** The admin page: how many people, how many came back lately, who is on the guest list. Only the owner of the project (403 otherwise). */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, async () => {
    const db = dbOrUnavailable();
    const [stats, people] = await Promise.all([adminStats(db), adminPeople(db)]);
    return { stats, people, signupMode: signupMode(process.env), gmailOn: gmailConfigured(), ownerEmail: (process.env.OWNER_EMAIL ?? "").trim().toLowerCase() };
  });
}
