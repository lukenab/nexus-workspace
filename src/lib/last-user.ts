/** Who signed in last on this browser: only shown on /login as "welcome back". Never contains a secret. */
export type LastUser = { name: string; email: string; image: string };

export const LAST_USER_KEY = "nx-last-user";

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Reads the stored JSON; anything malformed or without an email counts as "nobody". */
export function parseLastUser(raw: string | null | undefined): LastUser | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    const o = v as Record<string, unknown>;
    const email = text(o.email);
    return email ? { name: text(o.name), email, image: text(o.image) } : null;
  } catch {
    return null;
  }
}

/** Given name for the greeting. Vietnamese names end with it ("Nguyễn An Bình" → "Bình"). */
export function givenName(user: Pick<LastUser, "name" | "email">): string {
  const words = user.name.trim().split(/\s+/).filter(Boolean);
  return words.length ? words[words.length - 1] : user.email.split("@")[0];
}

/** Raw localStorage value, or null when storage is blocked or empty. */
export function readLastUserRaw(): string | null {
  try {
    return window.localStorage.getItem(LAST_USER_KEY);
  } catch {
    return null;
  }
}

export function saveLastUser(user: { name?: string | null; email?: string | null; image?: string | null }): void {
  if (!user.email) return;
  try {
    const value: LastUser = { name: user.name ?? "", email: user.email, image: user.image ?? "" };
    window.localStorage.setItem(LAST_USER_KEY, JSON.stringify(value));
  } catch {
    /* storage unavailable: the login screen just stays in its first-visit form */
  }
}
