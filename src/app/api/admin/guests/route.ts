import { z } from "zod";
import { allowEmail, listAllowedEmails, looksLikeEmail, normalizeEmail } from "@/db/repos/allowed-emails";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const addBody = z.object({ email: z.string().max(254), gmailBeta: z.boolean().optional(), spotify: z.boolean().optional() });

/**
 * Changes what one person may use beyond the basics: the Gmail trial and Spotify (what is not sent stays as it was; the address is a
 * key, so a person who has no row yet gets one). It has nothing to do with who may sign in: anybody with a verified Google account may.
 * Only the owner of the project. A role is never set here: whoever OWNER_EMAIL names is the owner, everybody else a member.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async () => {
    const body = await parseBody(req, addBody);
    const address = normalizeEmail(body.email);
    if (!looksLikeEmail(address)) throw new ApiError("validation", "Địa chỉ email không hợp lệ.", { email: "Địa chỉ email không hợp lệ." });
    const db = dbOrUnavailable();
    const existing = (await listAllowedEmails(db)).find((g) => g.email === address);
    await allowEmail(db, { email: address, role: existing?.role ?? "member", gmailBeta: body.gmailBeta ?? existing?.gmailBeta ?? false, spotify: body.spotify ?? existing?.spotify ?? false, note: existing?.note ?? "" });
    return { ok: true };
  });
}
