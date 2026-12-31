import { personOfDeviceKey } from "@/db/repos/device-keys";
import { dbOrUnavailable } from "@/lib/api/db";
import { UnauthorizedError } from "@/lib/auth/errors";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";
import { deviceKeyOf, hashDeviceKey } from "@/lib/device-key";

/**
 * Who a request of the desk assistant is for, from the key in its Authorization header. Only the owner of the project has such a key, and that is asked again
 * each time: a key of somebody who is not the owner (any more) is refused like a wrong one, 401.
 */
export async function requireDevice(req: Request): Promise<{ userId: string }> {
  const key = deviceKeyOf(req.headers.get("authorization"));
  if (!key) throw new UnauthorizedError();
  const person = await personOfDeviceKey(dbOrUnavailable(), hashDeviceKey(key));
  if (!person || !isOwnerEmail(person.email, process.env)) throw new UnauthorizedError();
  return { userId: person.userId };
}
