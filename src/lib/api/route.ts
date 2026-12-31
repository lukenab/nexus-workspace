import { connection } from "next/server";
import { RATE_LIMITS, type RateBucket } from "@/config/api";
import { requireDevice } from "@/lib/auth/require-device";
import { requireOwner, requireUser } from "@/lib/auth/require-user";
import { ApiError, errorResponse, toApiError } from "@/lib/api/errors";
import { isSameOrigin } from "@/lib/api/origin";
import { checkLimit, clientIp } from "@/lib/api/rate-limit";
import { captureError } from "@/lib/observability";

export type RouteOptions = {
  /** The request changes something: it must come from this site (Origin check). */
  mutates?: boolean;
  /** Which limit applies (config/api.ts); default crud. */
  bucket?: RateBucket;
  /** Only the owner of the project (OWNER_EMAIL): /api/admin/*. */
  owner?: boolean;
  /** No session needed: counted per IP address with the "public" bucket. */
  public?: boolean;
  /** Called by the desk assistant with its key instead of a session: /api/device/* (read only). Counted per IP address, before the key is looked up. */
  device?: boolean;
};
export type RouteContext = { userId: string; req: Request };

/**
 * The frame of every data route, so none can forget a step: never cached, a change must come from this site (403 otherwise),
 * `requireUser()` / `requireOwner()` first (the person's id comes from the session only, never from the request), the rate
 * limit, then the handler, and every error turned into the one error shape of lib/api/errors.ts. A handler returns the data
 * (sent as JSON) or a Response. Unknown errors are reported (without detail) and answered with a plain 500.
 */
export async function apiRoute(req: Request, options: RouteOptions, handler: (ctx: RouteContext) => Promise<unknown>): Promise<Response> {
  await connection(); // per request: cookies and env are runtime data
  try {
    if (options.mutates && !isSameOrigin(req)) throw new ApiError("forbidden");
    let userId = "";
    if (!options.public && !options.device) ({ userId } = options.owner ? await requireOwner() : await requireUser());
    const bucket: RateBucket = options.public || options.device ? "public" : (options.bucket ?? "crud");
    const limit = await checkLimit(bucket, options.public || options.device ? clientIp(req) : userId);
    if (!limit.ok) throw new ApiError("rate_limited", undefined, undefined, limit.retryAfterSec);
    if (options.device) ({ userId } = await requireDevice(req));

    const result = await handler({ userId, req });
    if (result instanceof Response) {
      result.headers.set("Cache-Control", "no-store");
      return result;
    }
    return Response.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store", "X-RateLimit-Limit": String(RATE_LIMITS[bucket].max), "X-RateLimit-Remaining": String(limit.remaining) } });
  } catch (error) {
    const apiError = toApiError(error);
    if (apiError.code === "internal") captureError(error, { where: `${req.method} ${new URL(req.url).pathname}` });
    return errorResponse(apiError);
  }
}
