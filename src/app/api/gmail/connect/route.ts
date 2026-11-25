import { NextResponse } from "next/server";
import { getUser } from "@/db/repos/users";
import { STATE_COOKIE, gmailRoute } from "@/lib/gmail/route";
import { beginConnect } from "@/lib/gmail/service";

/**
 * Starts the Gmail OAuth round trip (separate from signing in): sends the person to Google for read-only access, with a state
 * tied to them and a matching httpOnly cookie. It is a plain GET so a link or button can open it.
 */
export async function GET(req: Request) {
  return gmailRoute(req, { mutates: false }, async ({ deps }) => {
    const hint = (await getUser(deps.db, deps.userId))?.email;
    const { url, nonce } = beginConnect(deps, hint);
    const res = NextResponse.redirect(url);
    res.headers.set("Cache-Control", "no-store");
    res.cookies.set(STATE_COOKIE, nonce, {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(deps.env.redirectUri).protocol === "https:",
      path: "/api/gmail",
      maxAge: 600,
    });
    return res;
  });
}
