import { NextResponse, type NextRequest } from "next/server";
import { clearCookie, COOKIE, NO_STORE } from "@/lib/spotify/server";

/** Forgets the Spotify session (POST only, so a link or image cannot log the user out). */
export function POST(req: NextRequest) {
  const res = new NextResponse(null, { status: 204, headers: NO_STORE });
  clearCookie(res, req, COOKIE.refresh);
  clearCookie(res, req, COOKIE.pkce);
  return res;
}
