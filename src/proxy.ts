import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { authConfigured, gateDecision, type GateDecision } from "@/lib/auth-gate";

const respond = (decision: GateDecision, req: NextRequest) => {
  if (decision === "to-login") return NextResponse.redirect(new URL("/login", req.url));
  if (decision === "to-home") return NextResponse.redirect(new URL("/", req.url));
  if (decision === "unauthorized") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.next();
};

const production = process.env.NODE_ENV === "production";

// auth() is typed for route handlers; used as a wrapper it is a regular proxy function.
const guarded = auth((req) =>
  respond(gateDecision({ pathname: req.nextUrl.pathname, signedIn: Boolean(req.auth), configured: true, production }), req),
) as unknown as NextMiddleware;

/** Everything except the sign-in endpoints needs a session; signed-in visitors skip /login. */
export function proxy(req: NextRequest, event: NextFetchEvent) {
  if (authConfigured(process.env)) return guarded(req, event);
  return respond(gateDecision({ pathname: req.nextUrl.pathname, signedIn: false, configured: false, production }), req);
}

export const config = {
  // Not the auth endpoints, the cron endpoints and the ones of the desk assistant (no session there: they check CRON_SECRET or the key themselves), the public privacy and terms
  // pages (Google and visitors must reach them), Next internals, or files with an extension (icon, manifest, images).
  matcher: ["/((?!api/auth/|api/cron/|api/device/|api/health|privacy$|terms$|_next/|.*\\..*).*)"],
};
