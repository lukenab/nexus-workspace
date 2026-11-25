import * as repo from "@/db/repos/gmail";
import type { Db } from "@/db/types";
import { decryptToken, encryptToken } from "@/lib/gmail/crypto";
import type { GmailEnv } from "@/lib/gmail/env";
import {
  GoogleAuthError,
  GoogleRateLimitError,
  GoogleUnavailableError,
  authorizeUrl,
  exchangeCode,
  fetchProfileEmail,
  listRecentEmails,
  refreshAccessToken,
  revokeToken,
  withRetry,
} from "@/lib/gmail/google";
import { newState, verifyState } from "@/lib/gmail/state";

/**
 * What the Gmail API routes do, with the database, Google (`fetchImpl`), the clock and the pause between retries passed
 * in, so every rule here is tested without a network. Routes only add the session (`requireUser()`), the checks of the
 * request and the response.
 */

/** Opening Hộp thư asks for a sync; the server really calls Gmail only when the last good one is older than this. */
export const AUTO_SYNC_AFTER_MS = 15 * 60_000;
/** A person may start a sync at most this often (429 otherwise). */
export const SYNC_MIN_GAP_MS = 15_000;

export type GmailDeps = {
  db: Db;
  userId: string;
  env: GmailEnv;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
};

/** An email as the client sees it. No token, no message body. */
export type ItemDto = { id: string; messageId: string; from: string; subject: string; snippet: string; receivedAt: string };
export type GmailStateDto = { connected: boolean; status: "active" | "reauth" | null; googleEmail: string | null; lastSyncAt: string | null; items: ItemDto[] };

export type SyncOutcome = "synced" | "skipped" | "not_connected" | "reauth" | "rate_limited" | "unavailable";
export type SyncResult = { outcome: SyncOutcome; added: number; state: GmailStateDto };

/** The state or the code of the OAuth return did not match the person who is signed in. */
export class InvalidStateError extends Error {
  constructor() {
    super("Invalid OAuth state");
    this.name = "InvalidStateError";
  }
}

const clock = (d: GmailDeps) => (d.now ?? (() => new Date()))();

export async function getGmailState(db: Db, userId: string): Promise<GmailStateDto> {
  const connection = await repo.getConnection(db, userId);
  if (!connection) return { connected: false, status: null, googleEmail: null, lastSyncAt: null, items: [] };
  const items = connection.status === "active" ? await repo.listPending(db, userId) : [];
  return {
    connected: true,
    status: connection.status,
    googleEmail: connection.googleEmail,
    lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
    items: items.map((i) => ({ id: i.id, messageId: i.messageId, from: i.from, subject: i.subject, snippet: i.snippet, receivedAt: i.receivedAt.toISOString() })),
  };
}

/**
 * Fetches the latest 10 emails of the inbox into the waiting list. `auto` is the call made when Hộp thư opens: it is
 * skipped unless the last good sync is older than 15 minutes. Any call is refused (429) within 15 seconds of the previous
 * attempt. Google saying the credentials are gone turns the connection to `reauth`; rate limits and outages are retried
 * with pauses and then reported as `unavailable`.
 */
export async function syncGmail(deps: GmailDeps, options: { auto?: boolean } = {}): Promise<SyncResult> {
  const { db, userId, env } = deps;
  const now = clock(deps);
  const done = async (outcome: SyncOutcome, added = 0): Promise<SyncResult> => ({ outcome, added, state: await getGmailState(db, userId) });

  const connection = await repo.getConnection(db, userId);
  if (!connection) return done("not_connected");
  if (connection.status === "reauth") return done("reauth");
  if (options.auto && connection.lastSyncAt && now.getTime() - connection.lastSyncAt.getTime() < AUTO_SYNC_AFTER_MS) return done("skipped");
  if (!(await repo.claimSyncAttempt(db, userId, now, SYNC_MIN_GAP_MS))) return done("rate_limited");

  const retry = { sleep: deps.sleep };
  try {
    const refreshToken = decryptToken(connection.refreshTokenEnc, env.tokenKey);
    const accessToken = await withRetry(() => refreshAccessToken({ clientId: env.clientId, clientSecret: env.clientSecret, refreshToken }, deps.fetchImpl), retry);
    const emails = await withRetry(() => listRecentEmails(accessToken, deps.fetchImpl, 10), retry);
    const added = await repo.insertEmails(db, userId, emails);
    await repo.markSynced(db, userId, clock(deps));
    return done("synced", added);
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      await repo.markReauth(db, userId);
      return done("reauth");
    }
    if (error instanceof GoogleRateLimitError || error instanceof GoogleUnavailableError) return done("unavailable");
    throw error;
  }
}

/** The note made from a pending email of this person, or null (404: no such email for them, whether or not it exists). */
export const saveItem = (d: GmailDeps, id: string) => repo.saveEmail(d.db, d.userId, id, clock(d));
export const skipItem = (d: GmailDeps, id: string) => repo.skipEmail(d.db, d.userId, id);
export const saveAllItems = (d: GmailDeps) => repo.saveAllPending(d.db, d.userId, clock(d));
export const skipAllItems = (d: GmailDeps) => repo.skipAllPending(d.db, d.userId);

/**
 * Asks Google to revoke the grant (best effort), then removes the connection and the emails still waiting.
 * Notes already saved are kept.
 */
export async function disconnectGmail(deps: GmailDeps): Promise<{ removed: boolean; revoked: boolean }> {
  const connection = await repo.getConnection(deps.db, deps.userId);
  if (!connection) return { removed: false, revoked: false };
  let revoked = false;
  try {
    revoked = await revokeToken(decryptToken(connection.refreshTokenEnc, deps.env.tokenKey), deps.fetchImpl);
  } catch {
    /* an unreadable token cannot be revoked; the row is removed anyway */
  }
  const removed = await repo.deleteConnection(deps.db, deps.userId);
  return { removed, revoked };
}

/** The Google page to send the person to, and the nonce to keep in a cookie for the way back. */
export function beginConnect(deps: Pick<GmailDeps, "userId" | "env">, loginHint?: string): { url: string; nonce: string } {
  const { nonce, state } = newState(deps.userId, deps.env.authSecret);
  return { url: authorizeUrl({ clientId: deps.env.clientId, redirectUri: deps.env.redirectUri, state, loginHint }), nonce };
}

/**
 * The way back from Google: checks the state against the cookie and the signed-in person, trades the code for the
 * refresh token, finds the connected address, and stores the token encrypted. Returns the address.
 */
export async function finishConnect(deps: GmailDeps, input: { code: string; state: string | null; cookieNonce: string | null }): Promise<string> {
  const { db, userId, env } = deps;
  if (!verifyState({ state: input.state, cookieNonce: input.cookieNonce, userId, secret: env.authSecret })) throw new InvalidStateError();
  const tokens = await exchangeCode({ clientId: env.clientId, clientSecret: env.clientSecret, redirectUri: env.redirectUri, code: input.code }, deps.fetchImpl);
  const googleEmail = await fetchProfileEmail(tokens.accessToken, deps.fetchImpl);
  await repo.saveConnection(db, userId, { googleEmail, refreshTokenEnc: encryptToken(tokens.refreshToken, env.tokenKey), scope: tokens.scope });
  return googleEmail;
}
