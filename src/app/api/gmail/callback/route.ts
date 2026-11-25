import { NextResponse, type NextRequest } from "next/server";
import { STATE_COOKIE, gmailRoute } from "@/lib/gmail/route";
import { finishConnect } from "@/lib/gmail/service";

/**
 * Where Google sends the person back. The state must match the cookie and the signed-in person; then the code is traded for the
 * refresh token, which is stored encrypted. The person always lands on /note with a short result word (no details, no token).
 */
export async function GET(req: NextRequest) {
  return gmailRoute(req, { mutates: false }, async ({ deps }) => {
    const params = req.nextUrl.searchParams;
    const done = (result: "connected" | "denied" | "error") => {
      // The host of the registered redirect URI, so the cookie host and the landing host agree.
      const res = NextResponse.redirect(new URL(`/note?gmail=${result}`, deps.env.redirectUri));
      res.headers.set("Cache-Control", "no-store");
      res.cookies.set(STATE_COOKIE, "", { path: "/api/gmail", maxAge: 0 });
      return res;
    };
    if (params.get("error")) return done("denied"); // the person pressed "Cancel" at Google
    const code = params.get("code");
    if (!code) return done("error");
    try {
      await finishConnect(deps, { code, state: params.get("state"), cookieNonce: req.cookies.get(STATE_COOKIE)?.value ?? null });
      return done("connected");
    } catch {
      return done("error");
    }
  });
}
