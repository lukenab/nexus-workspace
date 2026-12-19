import { z } from "zod";
import { NotFoundError } from "@/db/errors";
import { findRecipientByEmail } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const lookupBody = z.object({ email: z.string().trim().max(320) });

/**
 * Finds the person with exactly this e-mail address, to send them something: `{ person: { id, email, name } }`. 404 when nobody has that address, and also when the person blocked the caller or
 * the address is the caller's own, so the answer never says who blocked whom. Each try tells whether an address has an account, so there are few of them (the `shareLookup` bucket, 20 an hour).
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, bucket: "shareLookup" }, async ({ userId }) => {
    const { email } = await parseBody(req, lookupBody);
    const person = await findRecipientByEmail(dbOrUnavailable(), userId, email);
    if (!person) throw new NotFoundError("recipient");
    return { person };
  });
}
