import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * The `state` of the Gmail OAuth round trip (CSRF protection tied to the person). It is `<nonce>.<mac>`, where the mac
 * is HMAC(AUTH_SECRET, userId + nonce). The nonce is also kept in an httpOnly cookie: the callback accepts only a state
 * that matches the cookie AND was made for the person who is now signed in.
 */

const mac = (userId: string, nonce: string, secret: string) => createHmac("sha256", secret).update(`${userId}:${nonce}`).digest("base64url");

export function newState(userId: string, secret: string): { nonce: string; state: string } {
  const nonce = randomBytes(18).toString("base64url");
  return { nonce, state: `${nonce}.${mac(userId, nonce, secret)}` };
}

export function verifyState(input: { state: string | null | undefined; cookieNonce: string | null | undefined; userId: string; secret: string }): boolean {
  const { state, cookieNonce, userId, secret } = input;
  if (!state || !cookieNonce) return false;
  const [nonce, given] = state.split(".");
  if (!nonce || !given || nonce !== cookieNonce) return false;
  const expected = Buffer.from(mac(userId, nonce, secret));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
