import { auth } from "@/auth";
import { NotFoundError } from "@/db/errors";
import { isUuid } from "@/db/with-user";

/** No valid session: answer 401. */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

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

/**
 * Turns the errors of this layer into responses for a route handler's `catch`: 401 without a session, 404 for a row
 * that is not the person's (the same answer whether it exists or not). Anything else is rethrown.
 */
export function toErrorResponse(error: unknown): Response {
  if (error instanceof UnauthorizedError) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (error instanceof NotFoundError) return Response.json({ error: "not_found" }, { status: 404 });
  throw error;
}
