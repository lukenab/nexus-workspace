/**
 * The small part of Google's API Nexus uses: the OAuth round trip for Gmail (read only) and the list of the latest
 * emails (headers and extract only). Every function takes `fetch` so tests can answer instead of Google.
 * Errors carry a code and never a body, a token or an email, so nothing sensitive can reach a log.
 */

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

type Fetch = typeof fetch;

/** Google no longer accepts the credentials (revoked, expired, or access removed): the person must connect again. */
export class GoogleAuthError extends Error {
  constructor(message = "Google rejected the credentials") {
    super(message);
    this.name = "GoogleAuthError";
  }
}
/** Too many requests (429): try again later. */
export class GoogleRateLimitError extends Error {
  constructor() {
    super("Google rate limit");
    this.name = "GoogleRateLimitError";
  }
}
/** Google (or the network) failed: try again later. */
export class GoogleUnavailableError extends Error {
  constructor(message = "Google is unavailable") {
    super(message);
    this.name = "GoogleUnavailableError";
  }
}
/** Anything else that went wrong with a request (for example a wrong client secret). */
export class GoogleRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleRequestError";
  }
}

export type EmailMeta = { messageId: string; threadId: string; fromName: string; subject: string; snippet: string; receivedAt: Date };

/* ---------- OAuth ---------- */

/** The page where the person allows Nexus to read Gmail. `access_type=offline` + `prompt=consent` make Google return a refresh token. */
export function authorizeUrl(input: { clientId: string; redirectUri: string; state: string; loginHint?: string }): string {
  const params = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state: input.state,
  });
  if (input.loginHint) params.set("login_hint", input.loginHint);
  return `${AUTH_URL}?${params.toString()}`;
}

async function post(f: Fetch, url: string, body: Record<string, string>): Promise<Response> {
  try {
    return await f(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
  } catch {
    throw new GoogleUnavailableError("network error");
  }
}

async function tokenError(res: Response): Promise<never> {
  if (res.status === 429) throw new GoogleRateLimitError();
  if (res.status >= 500) throw new GoogleUnavailableError(`token endpoint ${res.status}`);
  let code = "";
  try {
    code = String(((await res.json()) as { error?: unknown }).error ?? "");
  } catch {
    /* no body */
  }
  if (code === "invalid_grant") throw new GoogleAuthError();
  throw new GoogleRequestError(`token endpoint ${res.status} ${code}`.trim());
}

/** Trades the one-time code for the refresh token (kept encrypted by the caller) and a first access token. */
export async function exchangeCode(
  input: { clientId: string; clientSecret: string; redirectUri: string; code: string },
  f: Fetch = fetch,
): Promise<{ refreshToken: string; accessToken: string; scope: string }> {
  const res = await post(f, TOKEN_URL, {
    grant_type: "authorization_code",
    code: input.code,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    redirect_uri: input.redirectUri,
  });
  if (!res.ok) return tokenError(res);
  const data = (await res.json()) as { refresh_token?: string; access_token?: string; scope?: string };
  if (!data.refresh_token || !data.access_token) throw new GoogleRequestError("no refresh token returned");
  return { refreshToken: data.refresh_token, accessToken: data.access_token, scope: data.scope ?? GMAIL_SCOPE };
}

/** A short-lived access token from the refresh token. `invalid_grant` becomes GoogleAuthError. */
export async function refreshAccessToken(input: { clientId: string; clientSecret: string; refreshToken: string }, f: Fetch = fetch): Promise<string> {
  const res = await post(f, TOKEN_URL, {
    grant_type: "refresh_token",
    refresh_token: input.refreshToken,
    client_id: input.clientId,
    client_secret: input.clientSecret,
  });
  if (!res.ok) return tokenError(res);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new GoogleRequestError("no access token returned");
  return data.access_token;
}

/** Tells Google to forget the grant. Returns false when it could not (the caller still removes its own copy). */
export async function revokeToken(token: string, f: Fetch = fetch): Promise<boolean> {
  try {
    return (await post(f, REVOKE_URL, { token })).ok;
  } catch {
    return false;
  }
}

/* ---------- Gmail ---------- */

async function api(f: Fetch, accessToken: string, path: string): Promise<Response> {
  let res: Response;
  try {
    res = await f(`${API}${path}`, { headers: { authorization: `Bearer ${accessToken}` } });
  } catch {
    throw new GoogleUnavailableError("network error");
  }
  if (res.ok) return res;
  if (res.status === 401) throw new GoogleAuthError();
  if (res.status === 429) throw new GoogleRateLimitError();
  if (res.status >= 500) throw new GoogleUnavailableError(`gmail ${res.status}`);
  if (res.status === 403) {
    let reason = "";
    try {
      reason = JSON.stringify(((await res.json()) as { error?: { errors?: { reason?: string }[] } }).error?.errors?.[0]?.reason ?? "");
    } catch {
      /* no body */
    }
    if (/ateLimit/.test(reason)) throw new GoogleRateLimitError();
    throw new GoogleAuthError("access was removed or the scope is missing");
  }
  throw new GoogleRequestError(`gmail ${res.status}`);
}

/** The address of the connected account (`users.getProfile`; no extra scope needed). */
export async function fetchProfileEmail(accessToken: string, f: Fetch = fetch): Promise<string> {
  const res = await api(f, accessToken, "/profile");
  const email = ((await res.json()) as { emailAddress?: string }).emailAddress;
  if (!email) throw new GoogleRequestError("no address in the profile");
  return email;
}

/**
 * The latest `max` emails of the inbox (primary tab): one list call, then the headers of each message in parallel
 * (`format=metadata` with From, Subject, Date: never the body).
 */
export async function listRecentEmails(accessToken: string, f: Fetch = fetch, max = 10): Promise<EmailMeta[]> {
  const list = await api(f, accessToken, `/messages?${new URLSearchParams({ maxResults: String(max), labelIds: "INBOX", q: "category:primary" })}`);
  const ids = ((await list.json()) as { messages?: { id: string }[] }).messages ?? [];
  const query = "format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date";
  return Promise.all(
    ids.map(async ({ id }) => {
      const res = await api(f, accessToken, `/messages/${encodeURIComponent(id)}?${query}`);
      return toEmailMeta((await res.json()) as RawMessage);
    }),
  );
}

/* ---------- parsing ---------- */

type RawMessage = { id: string; threadId?: string; snippet?: string; internalDate?: string; payload?: { headers?: { name: string; value: string }[] } };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Gmail sends the snippet HTML-escaped. */
export const unescapeSnippet = (s: string): string =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });

/** Decodes RFC 2047 words ("=?UTF-8?B?...?=" and "=?UTF-8?Q?...?="), which carry accented subjects and names. */
export function decodeHeader(value: string): string {
  return value
    .replace(/\?=\s+=\?/g, "?==?")
    .replace(/=\?([\w-]+)\?([bq])\?([^?]*)\?=/gi, (m, charset: string, enc: string, text: string) => {
      try {
        const bytes =
          enc.toLowerCase() === "b"
            ? Buffer.from(text, "base64")
            : Buffer.from(text.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_x, h: string) => String.fromCharCode(parseInt(h, 16))), "latin1");
        return new TextDecoder(charset).decode(bytes);
      } catch {
        return m;
      }
    });
}

/** `"Name" <a@b.c>` → Name; a bare address stays the address. */
export function senderName(from: string): string {
  const decoded = decodeHeader(from).trim();
  const named = decoded.match(/^\s*"?([^"<]*?)"?\s*<[^>]*>\s*$/);
  const name = named?.[1]?.trim();
  return name || decoded.replace(/^<|>$/g, "");
}

function toEmailMeta(m: RawMessage): EmailMeta {
  const header = (n: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value ?? "";
  const internal = Number(m.internalDate);
  const dated = Date.parse(header("Date"));
  return {
    messageId: m.id,
    threadId: m.threadId ?? "",
    fromName: senderName(header("From")),
    subject: decodeHeader(header("Subject")),
    snippet: unescapeSnippet(m.snippet ?? ""),
    receivedAt: new Date(Number.isFinite(internal) && internal > 0 ? internal : Number.isFinite(dated) ? dated : Date.now()),
  };
}

/* ---------- retry ---------- */

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Tries again, spaced out, after a rate limit or a Google/network failure (never after "credentials rejected"). */
export async function withRetry<T>(fn: () => Promise<T>, options: { delays?: number[]; sleep?: (ms: number) => Promise<void> } = {}): Promise<T> {
  const { delays = [400, 1200], sleep = realSleep } = options;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const retryable = error instanceof GoogleRateLimitError || error instanceof GoogleUnavailableError;
      if (!retryable || attempt >= delays.length) throw error;
      await sleep(delays[attempt]);
    }
  }
}
