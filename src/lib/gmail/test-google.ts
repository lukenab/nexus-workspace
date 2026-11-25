/**
 * A stand-in for Google, for tests only: answers the token, revoke, profile and message requests the Gmail code makes,
 * can fail on demand, and remembers which URLs were called (never bodies or tokens).
 */

export const REFRESH_TOKEN = "REFRESH-TOKEN-SECRET-123";
export const ACCESS_TOKEN = "ACCESS-TOKEN-SECRET-456";

export type FakeMessage = { id: string; from: string; subject: string; snippet: string; internalDate: number };

/** Message number `n` (1 = newest): newer numbers have later dates. */
export const fakeMessage = (n: number): FakeMessage => ({
  id: `m${n}`,
  from: `Sender ${n} <sender${n}@example.com>`,
  subject: `Subject of email ${n}`,
  snippet: `Extract of email ${n} &amp; more`,
  internalDate: Date.parse("2026-11-20T00:00:00Z") + n * 3_600_000,
});

export function fakeGoogle(initial: { messages?: FakeMessage[]; profileEmail?: string } = {}) {
  const state = {
    messages: initial.messages ?? Array.from({ length: 12 }, (_, i) => fakeMessage(12 - i)),
    profileEmail: initial.profileEmail ?? "owner@gmail.com",
    /** false: the refresh token is rejected with invalid_grant. */
    refreshValid: true,
    /** Statuses to answer with, one per call to the Gmail list endpoint, before behaving normally. */
    listFailures: [] as number[],
    revokedTokens: [] as string[],
    calls: [] as string[],
  };

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    state.calls.push(`${init?.method ?? "GET"} ${url.origin}${url.pathname}`);
    const body = init?.body instanceof URLSearchParams ? init.body : new URLSearchParams();

    if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/token") {
      if (body.get("grant_type") === "authorization_code") {
        return body.get("code") === "good-code"
          ? json({ refresh_token: REFRESH_TOKEN, access_token: ACCESS_TOKEN, scope: "https://www.googleapis.com/auth/gmail.readonly" })
          : json({ error: "invalid_grant" }, 400);
      }
      return state.refreshValid && body.get("refresh_token") === REFRESH_TOKEN ? json({ access_token: ACCESS_TOKEN }) : json({ error: "invalid_grant" }, 400);
    }
    if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/revoke") {
      state.revokedTokens.push(body.get("token") ?? "");
      return json({});
    }

    const headers = new Headers(init?.headers);
    if (headers.get("authorization") !== `Bearer ${ACCESS_TOKEN}`) return json({ error: { message: "unauthorized" } }, 401);

    if (url.pathname === "/gmail/v1/users/me/profile") return json({ emailAddress: state.profileEmail });
    if (url.pathname === "/gmail/v1/users/me/messages") {
      const failure = state.listFailures.shift();
      if (failure) return json({ error: { message: "x" } }, failure);
      const max = Number(url.searchParams.get("maxResults") ?? "10");
      const newestFirst = [...state.messages].sort((a, b) => b.internalDate - a.internalDate).slice(0, max);
      return json({ messages: newestFirst.map((m) => ({ id: m.id, threadId: `t-${m.id}` })) });
    }
    const one = url.pathname.match(/^\/gmail\/v1\/users\/me\/messages\/(.+)$/);
    if (one) {
      const m = state.messages.find((x) => x.id === decodeURIComponent(one[1]));
      if (!m) return json({}, 404);
      return json({
        id: m.id,
        threadId: `t-${m.id}`,
        snippet: m.snippet,
        internalDate: String(m.internalDate),
        payload: { headers: [{ name: "From", value: m.from }, { name: "Subject", value: m.subject }, { name: "Date", value: new Date(m.internalDate).toUTCString() }] },
      });
    }
    return json({}, 404);
  };

  return { fetchImpl, state };
}
