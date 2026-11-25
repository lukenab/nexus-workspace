import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, parseTokenKey } from "@/lib/gmail/crypto";
import { gmailEnv } from "@/lib/gmail/env";
import {
  GMAIL_SCOPE,
  GoogleAuthError,
  GoogleRateLimitError,
  GoogleRequestError,
  GoogleUnavailableError,
  authorizeUrl,
  decodeHeader,
  exchangeCode,
  listRecentEmails,
  refreshAccessToken,
  revokeToken,
  senderName,
  unescapeSnippet,
  withRetry,
} from "@/lib/gmail/google";
import { emailToNote, formatReceived } from "@/lib/gmail/note";
import { newState, verifyState } from "@/lib/gmail/state";
import { ACCESS_TOKEN, REFRESH_TOKEN, fakeGoogle, fakeMessage } from "@/lib/gmail/test-google";

const KEY = Buffer.alloc(32, 7).toString("base64");

describe("token encryption (AES-256-GCM)", () => {
  it("round-trips and never stores the plain text", () => {
    const stored = encryptToken("refresh-secret", KEY);
    expect(stored.startsWith("v1.")).toBe(true);
    expect(stored).not.toContain("refresh-secret");
    expect(decryptToken(stored, KEY)).toBe("refresh-secret");
  });
  it("uses a fresh nonce each time", () => {
    expect(encryptToken("x", KEY)).not.toBe(encryptToken("x", KEY));
  });
  it("refuses a changed value, a wrong key or a foreign format", () => {
    const stored = encryptToken("refresh-secret", KEY);
    const [v, iv, tag, data] = stored.split(".");
    expect(() => decryptToken([v, iv, tag, data.slice(0, -2) + (data.endsWith("AA") ? "BB" : "AA")].join("."), KEY)).toThrow();
    expect(() => decryptToken(stored, Buffer.alloc(32, 8).toString("base64"))).toThrow();
    expect(() => decryptToken("plain-text", KEY)).toThrow();
  });
  it("needs a 32-byte key", () => {
    expect(() => parseTokenKey(undefined)).toThrow();
    expect(() => parseTokenKey(Buffer.alloc(16).toString("base64"))).toThrow();
    expect(parseTokenKey(KEY)).toHaveLength(32);
  });
});

describe("OAuth state", () => {
  const secret = "auth-secret";
  it("is accepted only with the same cookie, person and secret", () => {
    const { nonce, state } = newState("user-a", secret);
    expect(verifyState({ state, cookieNonce: nonce, userId: "user-a", secret })).toBe(true);
    expect(verifyState({ state, cookieNonce: nonce, userId: "user-b", secret })).toBe(false);
    expect(verifyState({ state, cookieNonce: "other", userId: "user-a", secret })).toBe(false);
    expect(verifyState({ state, cookieNonce: nonce, userId: "user-a", secret: "other" })).toBe(false);
    expect(verifyState({ state: `${nonce}.forged`, cookieNonce: nonce, userId: "user-a", secret })).toBe(false);
    expect(verifyState({ state: null, cookieNonce: nonce, userId: "user-a", secret })).toBe(false);
    expect(verifyState({ state, cookieNonce: null, userId: "user-a", secret })).toBe(false);
  });
});

describe("authorize URL", () => {
  it("asks for read-only access, offline, with consent and the state", () => {
    const url = new URL(authorizeUrl({ clientId: "cid", redirectUri: "https://x.test/api/gmail/callback", state: "s.t", loginHint: "me@gmail.com" }));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "cid",
      redirect_uri: "https://x.test/api/gmail/callback",
      response_type: "code",
      scope: GMAIL_SCOPE,
      access_type: "offline",
      prompt: "consent",
      state: "s.t",
      login_hint: "me@gmail.com",
    });
    expect(GMAIL_SCOPE).toBe("https://www.googleapis.com/auth/gmail.readonly");
  });
});

describe("reading Gmail headers", () => {
  it("decodes encoded words (B and Q) in subjects and names", () => {
    expect(decodeHeader("=?UTF-8?B?Tmjhuq9jIG7hu5lwIGLDoGkgbGFiIDU=?=")).toBe("Nhắc nộp bài lab 5");
    expect(decodeHeader("=?UTF-8?Q?Caf=C3=A9_menu?=")).toBe("Café menu");
    expect(decodeHeader("=?UTF-8?B?SGVsbG8g?= =?UTF-8?B?V29ybGQ=?=")).toBe("Hello World");
    expect(decodeHeader("plain subject")).toBe("plain subject");
  });
  it("takes the display name of the sender, or the address", () => {
    expect(senderName('"Giảng viên SDN302" <gv@fpt.edu.vn>')).toBe("Giảng viên SDN302");
    expect(senderName("GitHub <noreply@github.com>")).toBe("GitHub");
    expect(senderName("<noreply@x.com>")).toBe("noreply@x.com");
    expect(senderName("bare@x.com")).toBe("bare@x.com");
    expect(senderName("=?UTF-8?B?Tmjhu5NtIEVYRTEwMQ==?= <n@x.com>")).toBe("Nhồm EXE101");
  });
  it("unescapes the HTML entities of a snippet", () => {
    expect(unescapeSnippet("Tom &amp; Jerry &lt;3 &#39;hi&#39; &quot;x&quot; &#x41;")).toBe("Tom & Jerry <3 'hi' \"x\" A");
    expect(unescapeSnippet("no entities")).toBe("no entities");
  });
});

describe("Google requests", () => {
  const cfg = { clientId: "cid", clientSecret: "csecret" };

  it("lists the latest emails with headers only (no body asked for) and parses them", async () => {
    const g = fakeGoogle();
    const emails = await listRecentEmails(ACCESS_TOKEN, g.fetchImpl, 10);
    expect(emails).toHaveLength(10);
    expect(emails[0]).toMatchObject({ messageId: "m12", threadId: "t-m12", fromName: "Sender 12", subject: "Subject of email 12", snippet: "Extract of email 12 & more" });
    expect(emails[0].receivedAt.getTime()).toBeGreaterThan(emails[9].receivedAt.getTime());
    expect(g.state.calls.filter((c) => c.includes("/messages/")).length).toBe(10);
  });
  it("turns each failure into its own error", async () => {
    const g = fakeGoogle();
    g.state.refreshValid = false;
    await expect(refreshAccessToken({ ...cfg, refreshToken: REFRESH_TOKEN }, g.fetchImpl)).rejects.toBeInstanceOf(GoogleAuthError);
    await expect(listRecentEmails("wrong-token", g.fetchImpl)).rejects.toBeInstanceOf(GoogleAuthError);
    const g2 = fakeGoogle();
    g2.state.listFailures.push(429);
    await expect(listRecentEmails(ACCESS_TOKEN, g2.fetchImpl)).rejects.toBeInstanceOf(GoogleRateLimitError);
    g2.state.listFailures.push(503);
    await expect(listRecentEmails(ACCESS_TOKEN, g2.fetchImpl)).rejects.toBeInstanceOf(GoogleUnavailableError);
    const offline: typeof fetch = async () => {
      throw new TypeError("network down");
    };
    await expect(listRecentEmails(ACCESS_TOKEN, offline)).rejects.toBeInstanceOf(GoogleUnavailableError);
    await expect(exchangeCode({ ...cfg, redirectUri: "r", code: "bad-code" }, g.fetchImpl)).rejects.toBeInstanceOf(GoogleAuthError);
  });
  it("does not accept an exchange that returns no refresh token", async () => {
    const f: typeof fetch = async () => new Response(JSON.stringify({ access_token: "a" }), { status: 200 });
    await expect(exchangeCode({ ...cfg, redirectUri: "r", code: "c" }, f)).rejects.toBeInstanceOf(GoogleRequestError);
  });
  it("the error messages never contain a token or an email", async () => {
    const g = fakeGoogle();
    g.state.refreshValid = false;
    const error = await refreshAccessToken({ ...cfg, refreshToken: REFRESH_TOKEN }, g.fetchImpl).catch((e: Error) => e);
    expect(String((error as Error).message)).not.toContain(REFRESH_TOKEN);
  });
  it("revokes a token, and says false when it cannot", async () => {
    const g = fakeGoogle();
    expect(await revokeToken(REFRESH_TOKEN, g.fetchImpl)).toBe(true);
    expect(g.state.revokedTokens).toEqual([REFRESH_TOKEN]);
    const offline: typeof fetch = async () => {
      throw new TypeError("down");
    };
    expect(await revokeToken("t", offline)).toBe(false);
  });
});

describe("retry", () => {
  it("retries a rate limit or an outage with pauses, and gives up after the last pause", async () => {
    const pauses: number[] = [];
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls++;
        if (calls < 3) throw new GoogleUnavailableError();
        return "ok";
      },
      { sleep: async (ms) => void pauses.push(ms) },
    );
    expect(result).toBe("ok");
    expect(pauses).toEqual([400, 1200]);
    await expect(withRetry(async () => Promise.reject(new GoogleRateLimitError()), { sleep: async () => {} })).rejects.toBeInstanceOf(GoogleRateLimitError);
  });
  it("never retries rejected credentials", async () => {
    let calls = 0;
    await expect(
      withRetry(async () => {
        calls++;
        throw new GoogleAuthError();
      }, { sleep: async () => {} }),
    ).rejects.toBeInstanceOf(GoogleAuthError);
    expect(calls).toBe(1);
  });
});

describe("when an email arrived", () => {
  const now = new Date("2026-11-25T05:00:00Z"); // 12:00 on the 25th in Asia/Saigon
  it("reads like the list in Hộp thư", () => {
    expect(formatReceived(new Date("2026-11-25T01:48:00Z"), now)).toBe("08:48");
    expect(formatReceived(new Date("2026-11-24T20:00:00Z"), now)).toBe("03:00"); // 03:00 on the 25th (Saigon): still today
    expect(formatReceived(new Date("2026-11-24T10:00:00Z"), now)).toBe("Hôm qua");
    expect(formatReceived(new Date("2026-11-22T10:00:00Z"), now)).toBe("3 ngày trước");
    expect(formatReceived(new Date("2026-11-10T10:00:00Z"), now)).toBe("10/11");
  });
  it("makes the same note on the server and in the app", () => {
    expect(emailToNote({ from: "GitHub", subject: "Hi", snippet: "Body" }, "08:48")).toEqual({
      title: "Hi",
      blocks: [
        { k: "p", text: "Từ GitHub · 08:48" },
        { k: "quote", text: "Body" },
      ],
    });
  });
});

describe("environment", () => {
  const full = { AUTH_GOOGLE_ID: "i", AUTH_GOOGLE_SECRET: "s", GMAIL_REDIRECT_URI: "https://x/api/gmail/callback", GMAIL_TOKEN_KEY: KEY, AUTH_SECRET: "a", DATABASE_URL: "postgres://x" };
  it("is on only when everything is set", () => {
    expect(gmailEnv(full)).toMatchObject({ clientId: "i", redirectUri: "https://x/api/gmail/callback" });
    for (const name of Object.keys(full)) expect(gmailEnv({ ...full, [name]: "" })).toBeNull();
  });
  it("fake messages are numbered newest last (sanity of the test helper)", () => {
    expect(fakeMessage(2).internalDate).toBeGreaterThan(fakeMessage(1).internalDate);
  });
});
