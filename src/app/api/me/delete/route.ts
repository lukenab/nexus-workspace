import { z } from "zod";
import { ACCOUNT_DELETE_WORD } from "@/config/account";
import { deleteAccount } from "@/db/repos/account";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { gmailEnv } from "@/lib/gmail/env";
import { disconnectGmail } from "@/lib/gmail/service";
import { getObjectStore, objectStoreConfigured } from "@/lib/object-store";
import { captureError } from "@/lib/observability";

const body = z.object({ confirm: z.string().max(40) });

/**
 * Deletes the person's account and everything in it, for good: Gmail access is revoked at Google (best effort), the rows go in
 * one statement (cascade), then the files in the bucket. The browser then signs out. 422 unless the person typed the word.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, bucket: "account" }, async ({ userId }) => {
    const { confirm } = await parseBody(req, body);
    if (confirm.trim().toUpperCase() !== ACCOUNT_DELETE_WORD) throw new ApiError("validation", `Gõ ${ACCOUNT_DELETE_WORD} để xác nhận.`, { confirm: `Gõ ${ACCOUNT_DELETE_WORD} để xác nhận.` });
    const db = dbOrUnavailable();

    // The Gmail grant lives at Google, not in our database: ask Google to revoke it before the connection row disappears.
    const env = gmailEnv();
    if (env) {
      try {
        await disconnectGmail({ db, userId, env });
      } catch {
        /* the row goes with the account anyway; the grant can also be removed in the Google account settings */
      }
    }

    const { removed, fileKeys } = await deleteAccount(db, userId);
    if (!removed) throw new ApiError("not_found");

    if (fileKeys.length > 0 && objectStoreConfigured()) {
      const store = getObjectStore();
      await Promise.all(
        fileKeys.map((key) =>
          store.remove(key).catch((error) => {
            // the account is already gone; a file that cannot be removed now stays until the bucket's lifecycle rule clears it
            captureError(error, { where: "POST /api/me/delete (file)" });
          }),
        ),
      );
    }
    return { ok: true };
  });
}
