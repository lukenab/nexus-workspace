import { z } from "zod";
import { allowEmail, listAllowedEmails, looksLikeEmail, normalizeEmail, removeAllowedEmail } from "@/db/repos/allowed-emails";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";

const email = z.string().max(254);
const addBody = z.object({ email, gmailBeta: z.boolean().optional(), spotify: z.boolean().optional(), note: z.string().max(200).optional() });
const removeBody = z.object({ email });

/**
 * Adds an address to the guest list, or changes its Gmail access, Spotify access and note (the address is a key: sending it again updates it).
 * Only the owner of the project. A role is never set here: whoever OWNER_EMAIL names is the owner, everybody else a member.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async () => {
    const body = await parseBody(req, addBody);
    const address = normalizeEmail(body.email);
    if (!looksLikeEmail(address)) throw new ApiError("validation", "Địa chỉ email không hợp lệ.", { email: "Địa chỉ email không hợp lệ." });
    const db = dbOrUnavailable();
    const existing = (await listAllowedEmails(db)).find((g) => g.email === address);
    await allowEmail(db, { email: address, role: existing?.role ?? "member", gmailBeta: body.gmailBeta ?? existing?.gmailBeta ?? false, spotify: body.spotify ?? existing?.spotify ?? false, note: body.note ?? existing?.note ?? "" });
    return { ok: true };
  });
}

/** Takes an address off the guest list. Whoever already signed in keeps their account and data; only a new sign-in is refused. */
export function DELETE(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async () => {
    const { email: raw } = await parseBody(req, removeBody);
    if (isOwnerEmail(raw, process.env)) throw new ApiError("validation", "Không thể xóa chủ dự án khỏi danh sách.");
    const removed = await removeAllowedEmail(dbOrUnavailable(), raw);
    if (!removed) throw new ApiError("not_found");
    return { ok: true };
  });
}
