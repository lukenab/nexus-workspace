import { NextResponse, type NextRequest } from "next/server";
import { appUrl, clearCookie, COOKIE, requestToken, setRefreshCookie, spotifyEnv, unseal } from "@/lib/spotify/server";

/** Spotify redirects here with ?code&state (or ?error). Exchanges the code and stores only the refresh token. */
export async function GET(req: NextRequest) {
  const env = spotifyEnv();
  const back = (result: string) => appUrl(req, `/relax?spotify=${result}`, env);
  if (!env) return NextResponse.redirect(back("unconfigured"));

  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  const pkce = unseal<{ v: string; s: string }>(req.cookies.get(COOKIE.pkce)?.value, env.secret);

  const finish = (url: URL) => {
    const res = NextResponse.redirect(url);
    res.headers.set("Cache-Control", "no-store");
    clearCookie(res, req, COOKIE.pkce);
    return res;
  };

  if (params.get("error")) return finish(back(params.get("error") === "access_denied" ? "denied" : "error"));
  if (!code || !pkce || params.get("state") !== pkce.s) return finish(back("error"));

  const token = await requestToken({
    grant_type: "authorization_code",
    code,
    redirect_uri: env.redirectUri,
    client_id: env.clientId,
    code_verifier: pkce.v,
  });
  if (!token.ok || !token.data.refresh_token) return finish(back("error"));

  const res = finish(back("connected"));
  setRefreshCookie(res, req, token.data.refresh_token, env.secret);
  return res;
}
