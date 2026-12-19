import { auth } from "@/auth";
import { NotFoundError } from "@/db/errors";
import { isUuid } from "@/db/with-user";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/errors";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";

export { ForbiddenError, UnauthorizedError };

/**
 * Who is asking, from the session cookie only. Every route handler and server action calls this first, and passes
 * the `userId` on to the data layer. The id is never taken from a body, a query string or a path parameter.
 */
export async function requireUser(): Promise<{ userId: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!isUuid(userId)) throw new UnauthorizedError();
  return { userId };
}

/** Like requireUser(), and the person must be the owner of the project (OWNER_EMAIL): for /api/admin/*. */
export async function requireOwner(): Promise<{ userId: string; email: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!isUuid(userId)) throw new UnauthorizedError();
  const email = session?.user?.email ?? "";
  if (!isOwnerEmail(email, process.env)) throw new ForbiddenError();
  return { userId, email };
}

/** Is the signed-in person the owner of the project? For the routes that open to everybody but treat the owner differently (the list of recipients, the limits on sending). */
export async function isOwnerSession(): Promise<boolean> {
  const session = await auth();
  return isOwnerEmail(session?.user?.email, process.env);
}

/**
 * Turns the errors of this layer into responses for a route handler's `catch`: 401 without a session, 404 for a row
 * that is not the person's (the same answer whether it exists or not). Anything else is rethrown.
 */
export function toErrorResponse(error: unknown): Response {
  if (error instanceof UnauthorizedError) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (error instanceof ForbiddenError) return Response.json({ error: "forbidden" }, { status: 403 });
  if (error instanceof NotFoundError) return Response.json({ error: "not_found" }, { status: 404 });
  throw error;
}
