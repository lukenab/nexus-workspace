import { connection } from "next/server";
import { getDb } from "@/db/client";
import { getUser } from "@/db/repos/users";
import { isSameOrigin } from "@/lib/api/origin";
import { featureAccessOf } from "@/lib/auth/feature-access";
import { requireUser, toErrorResponse } from "@/lib/auth/require-user";
import { gmailEnv } from "@/lib/gmail/env";
import type { GmailDeps } from "@/lib/gmail/service";

export const NO_STORE = { "Cache-Control": "no-store" } as const;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...NO_STORE, ...headers } });

export { isSameOrigin };

type Handler = (ctx: { deps: GmailDeps; req: Request }) => Promise<Response>;

/**
 * The frame of every Gmail route: never cached, 404 when Gmail is not set up, 403 for a change that does not come from this
 * site, `requireUser()` first (401 without a session; the person's id comes from the session only), 403 unless Gmail is allowed for
 * them (see featureAccessOf), and the data layer's
 * errors turned into 401/404. Nothing here logs.
 */
export async function gmailRoute(req: Request, options: { mutates: boolean; open?: boolean }, handler: Handler): Promise<Response> {
  await connection(); // always per request: env and cookies are runtime data
  const env = gmailEnv();
  if (!env) return json({ error: "unconfigured" }, 404);
  if (options.mutates && !isSameOrigin(req)) return json({ error: "forbidden" }, 403);
  try {
    const { userId } = await requireUser();
    const db = getDb();
    // Only the owner and the people the owner switched Gmail on for (admin page): 403 for the others, whatever they ask. `open` routes
    // (disconnect) stay open so a person who loses access can still remove what was kept for them.
    if (!options.open && !(await featureAccessOf(db, (await getUser(db, userId))?.email)).gmail) return json({ error: "forbidden" }, 403);
    return await handler({ deps: { db, userId, env }, req });
  } catch (error) {
    const response = toErrorResponse(error);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}

/** The cookie that carries the OAuth nonce to the callback. */
export const STATE_COOKIE = "nx-gmail-state";
