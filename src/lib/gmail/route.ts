import { connection } from "next/server";
import { getDb } from "@/db/client";
import { requireUser, toErrorResponse } from "@/lib/auth/require-user";
import { gmailEnv } from "@/lib/gmail/env";
import type { GmailDeps } from "@/lib/gmail/service";

export const NO_STORE = { "Cache-Control": "no-store" } as const;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...NO_STORE, ...headers } });

/**
 * A request that changes something must come from this site: when the browser says where it came from (`Origin`), it has to
 * be our own host. (The cookies are SameSite=Lax as well; this is a second check.)
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Handler = (ctx: { deps: GmailDeps; req: Request }) => Promise<Response>;

/**
 * The frame of every Gmail route: never cached, 404 when Gmail is not set up, 403 for a change that does not come from this
 * site, `requireUser()` first (401 without a session; the person's id comes from the session only), and the data layer's
 * errors turned into 401/404. Nothing here logs.
 */
export async function gmailRoute(req: Request, options: { mutates: boolean }, handler: Handler): Promise<Response> {
  await connection(); // always per request: env and cookies are runtime data
  const env = gmailEnv();
  if (!env) return json({ error: "unconfigured" }, 404);
  if (options.mutates && !isSameOrigin(req)) return json({ error: "forbidden" }, 403);
  try {
    const { userId } = await requireUser();
    return await handler({ deps: { db: getDb(), userId, env }, req });
  } catch (error) {
    const response = toErrorResponse(error);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}

/** The cookie that carries the OAuth nonce to the callback. */
export const STATE_COOKIE = "nx-gmail-state";
