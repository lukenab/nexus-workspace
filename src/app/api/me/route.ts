import { auth } from "@/auth";
import { databaseConfigured, getDb } from "@/db/client";
import { touchLastSeen } from "@/db/repos/users";
import { apiRoute } from "@/lib/api/route";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";

/**
 * Who the session is: the person's id (to tell whose data a browser holds) and whether they own the project. Every page asks this
 * when it opens, so it is also where "last seen" is noted (the admin page counts who was here today, this week, this month).
 */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const session = await auth();
    if (databaseConfigured()) {
      try {
        await touchLastSeen(getDb(), userId);
      } catch {
        /* counting visits must never stop the page from opening */
      }
    }
    return { userId, owner: isOwnerEmail(session?.user?.email, process.env) };
  });
}
