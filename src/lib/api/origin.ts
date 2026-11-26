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
