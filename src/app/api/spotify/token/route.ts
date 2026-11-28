import { connection, NextResponse, type NextRequest } from "next/server";
import { spotifyAccess } from "@/lib/spotify/access";
import { clearCookie, COOKIE, NO_STORE, readRefreshToken, requestToken, setRefreshCookie, spotifyEnv } from "@/lib/spotify/server";

/**
 * Returns a fresh short-lived access token for the Web Playback SDK, using the refresh
 * token from the sealed httpOnly cookie, for the people allowed to use Spotify (403 for the others). 204 means "not connected" (a normal state, so no error
 * status that would log on every page load); 404 means Spotify is not configured.
 */
export async function GET(req: NextRequest) {
  await connection(); // Always per request, never prerendered (env and cookies are runtime data).
  const env = spotifyEnv();
  if (!env) return NextResponse.json({ error: "unconfigured" }, { status: 404, headers: NO_STORE });

  // Only the people the owner chose (and the owner): the token is what lets a browser play, so this is where it is enforced.
  const access = await spotifyAccess();
  if (access !== "ok") return NextResponse.json({ error: access }, { status: access === "forbidden" ? 403 : 401, headers: NO_STORE });

  const refreshToken = readRefreshToken(req, env.secret);
  if (!refreshToken) return new NextResponse(null, { status: 204, headers: NO_STORE });

  const token = await requestToken({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: env.clientId });

  if (!token.ok) {
    // invalid_grant: revoked or expired; forget it so the UI offers "Kết nối Spotify" again.
    if (token.error === "invalid_grant") {
      const res = new NextResponse(null, { status: 204, headers: NO_STORE });
      clearCookie(res, req, COOKIE.refresh);
      return res;
    }
    return NextResponse.json({ error: token.error }, { status: 502, headers: NO_STORE });
  }

  const res = NextResponse.json(
    { access_token: token.data.access_token, expires_in: token.data.expires_in },
    { headers: NO_STORE },
  );
  // Spotify may rotate the refresh token (always for PKCE clients).
  if (token.data.refresh_token) setRefreshCookie(res, req, token.data.refresh_token, env.secret);
  return res;
}
