import { auth } from "@/auth";
import { apiRoute } from "@/lib/api/route";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";

/** Who the session is: the person's id (to tell whose data a browser holds) and whether they own the project. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const session = await auth();
    return { userId, owner: isOwnerEmail(session?.user?.email, process.env) };
  });
}
