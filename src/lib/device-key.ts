import { createHash, randomBytes } from "node:crypto";

/** The key Mavis (the owner's desk assistant) sends as `Authorization: Bearer nxm_…`: 256 random bits, so a plain SHA-256 is enough to keep it. */
const KEY = /^nxm_[A-Za-z0-9_-]{43}$/;

export const makeDeviceKey = (): string => `nxm_${randomBytes(32).toString("base64url")}`;
export const hashDeviceKey = (key: string): string => createHash("sha256").update(key).digest("hex");

/** The key in an Authorization header, or null when there is none or it cannot be one of ours. */
export function deviceKeyOf(header: string | null): string | null {
  const key = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return KEY.test(key) ? key : null;
}
