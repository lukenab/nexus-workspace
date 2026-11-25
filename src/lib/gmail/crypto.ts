import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for the Gmail refresh token. The key is GMAIL_TOKEN_KEY (32 random bytes, base64). A stored value is
 * `v1.<iv>.<tag>.<ciphertext>` (base64url parts); the tag makes any change to it fail to decrypt.
 */

const VERSION = "v1";

export function parseTokenKey(keyBase64: string | undefined): Buffer {
  const key = Buffer.from((keyBase64 ?? "").trim(), "base64");
  if (key.length !== 32) throw new Error("GMAIL_TOKEN_KEY must be 32 random bytes encoded as base64");
  return key;
}

export function encryptToken(plain: string, keyBase64: string | undefined): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", parseTokenKey(keyBase64), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

/** Throws when the value is not ours, was changed, or the key is wrong. */
export function decryptToken(stored: string, keyBase64: string | undefined): string {
  const [version, iv, tag, data] = stored.split(".");
  if (version !== VERSION || !iv || !tag || !data) throw new Error("Unsupported token format");
  const decipher = createDecipheriv("aes-256-gcm", parseTokenKey(keyBase64), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
