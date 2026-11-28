import { NextResponse, type NextRequest } from "next/server";
import { SPOTIFY_SCOPES } from "@/config/music";
import { spotifyAccess } from "@/lib/spotify/access";
import { appUrl, createPkce, setPkceCookie, SPOTIFY_ACCOUNTS, spotifyEnv } from "@/lib/spotify/server";

/** Starts the PKCE flow: stores verifier + state in a sealed cookie, then redirects to Spotify. */
export async function GET(req: NextRequest) {
  const env = spotifyEnv();
  if (!env) return NextResponse.redirect(appUrl(req, "/relax?spotify=unconfigured", null));

  // Opened on another host (e.g. localhost)? Hop to the redirect URI's host first so the
  // PKCE cookie and the session cookie live on the same origin as the callback.
  if (req.headers.get("host") !== new URL(env.redirectUri).host) {
    return NextResponse.redirect(appUrl(req, "/api/spotify/login", env));
  }

  // Not on the list of people the owner allowed: say so instead of starting a login that would end in a token nobody gets.
  if ((await spotifyAccess()) === "forbidden") return NextResponse.redirect(appUrl(req, "/relax?spotify=forbidden", env));

  const { verifier, challenge, state } = createPkce();
  const url = new URL(`${SPOTIFY_ACCOUNTS}/authorize`);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env.clientId,
    scope: SPOTIFY_SCOPES.join(" "),
    redirect_uri: env.redirectUri,
    state,
    code_challenge_method: "S256",
    code_challenge: challenge,
  }).toString();

  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "no-store");
  setPkceCookie(res, req, { v: verifier, s: state }, env.secret);
  return res;
}
