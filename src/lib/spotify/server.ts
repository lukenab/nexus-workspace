import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Server-only helpers for the Spotify Authorization Code + PKCE flow.
 * The refresh token never leaves the server except inside an encrypted httpOnly cookie;
 * the browser only ever receives short-lived access tokens from /api/spotify/token.
 */

export const SPOTIFY_ACCOUNTS = "https://accounts.spotify.com";
const DEFAULT_REDIRECT_URI = "http://127.0.0.1:3100/api/spotify/callback";

/** Cookie names (scoped to /api/spotify so pages never see them). */
export const COOKIE = { pkce: "nx_sp_pkce", refresh: "nx_sp_rt" } as const;
const COOKIE_PATH = "/api/spotify";
const PKCE_MAX_AGE = 10 * 60;
const REFRESH_MAX_AGE = 180 * 24 * 60 * 60;

export type SpotifyEnv = { clientId: string; redirectUri: string; secret: string };

/** Returns the config, or null when Spotify is not set up (the app then stays in preview mode). */
export function spotifyEnv(): SpotifyEnv | null {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const secret = process.env.SPOTIFY_COOKIE_SECRET?.trim();
  if (!clientId || !secret || secret.length < 32) return null;
  return { clientId, secret, redirectUri: process.env.SPOTIFY_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI };
}

/** True when both SPOTIFY_CLIENT_ID and a SPOTIFY_COOKIE_SECRET (≥ 32 chars) are present. */
export const spotifyConfigured = () => spotifyEnv() !== null;

/* ---------- PKCE ---------- */

const b64url = (buf: Buffer) => buf.toString("base64url");

export function createPkce() {
  const verifier = b64url(randomBytes(64));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const state = b64url(randomBytes(16));
  return { verifier, challenge, state };
}

/* ---------- Sealed cookies (AES-256-GCM) ---------- */

const keyFor = (secret: string) => createHash("sha256").update(`nexus-spotify:${secret}`).digest();

export function seal(value: unknown, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return b64url(Buffer.concat([iv, cipher.getAuthTag(), body]));
}

export function unseal<T>(sealed: string | undefined, secret: string): T | null {
  if (!sealed) return null;
  try {
    const raw = Buffer.from(sealed, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", keyFor(secret), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

const isHttps = (req: NextRequest) =>
  req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https";

/**
 * Absolute URL on the app's public origin. `req.url` in dev reports the server's own hostname
 * (localhost), which would move the user off 127.0.0.1 and lose the cookies, so we use the
 * registered redirect URI's origin, or the Host header when Spotify is not configured.
 */
export function appUrl(req: NextRequest, path: string, env: SpotifyEnv | null): URL {
  if (env) return new URL(path, new URL(env.redirectUri).origin);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return new URL(path, host ? `${isHttps(req) ? "https" : "http"}://${host}` : req.url);
}

const cookieBase = (req: NextRequest) => ({
  httpOnly: true,
  // Secure whenever served over HTTPS; local dev runs on http://127.0.0.1.
  secure: isHttps(req),
  sameSite: "lax" as const,
  path: COOKIE_PATH,
});

export function setPkceCookie(res: NextResponse, req: NextRequest, value: { v: string; s: string }, secret: string) {
  res.cookies.set(COOKIE.pkce, seal(value, secret), { ...cookieBase(req), maxAge: PKCE_MAX_AGE });
}

export function setRefreshCookie(res: NextResponse, req: NextRequest, refreshToken: string, secret: string) {
  res.cookies.set(COOKIE.refresh, seal({ rt: refreshToken }, secret), { ...cookieBase(req), maxAge: REFRESH_MAX_AGE });
}

export function clearCookie(res: NextResponse, req: NextRequest, name: string) {
  res.cookies.set(name, "", { ...cookieBase(req), maxAge: 0 });
}

export function readRefreshToken(req: NextRequest, secret: string): string | null {
  return unseal<{ rt: string }>(req.cookies.get(COOKIE.refresh)?.value, secret)?.rt ?? null;
}

/* ---------- Token endpoint ---------- */

export type TokenResponse = {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token?: string;
};

export type TokenResult = { ok: true; data: TokenResponse } | { ok: false; status: number; error: string };

/** POST /api/token (public client: no client secret, client_id in the body). */
export async function requestToken(params: Record<string, string>): Promise<TokenResult> {
  try {
    const res = await fetch(`${SPOTIFY_ACCOUNTS}/api/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as Partial<TokenResponse> & { error?: string };
    if (!res.ok || !json.access_token) return { ok: false, status: res.status, error: json.error ?? "token_error" };
    return { ok: true, data: json as TokenResponse };
  } catch {
    return { ok: false, status: 502, error: "network" };
  }
}

export const NO_STORE = { "Cache-Control": "no-store" } as const;
