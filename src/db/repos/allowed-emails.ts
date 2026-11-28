import { sql } from "drizzle-orm";
import { InvalidError } from "@/db/errors";
import type { Db } from "@/db/types";

/**
 * The guest list (see drizzle/0010): who may sign in while SIGNUP_MODE is "invite", who may use the Gmail trial and who may use Spotify. The app
 * role has no access to the table itself, only to these four database functions, so nothing else can read or change it. The
 * functions that change the list must be called only after `requireOwner()` (the admin routes).
 */
export type AllowedRole = "owner" | "member";
export type AllowedEmail = { email: string; role: AllowedRole; gmailBeta: boolean; spotify: boolean; note: string; invitedAt: string };

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
/** Not a full validator: something@something.something, no spaces, at most 254 characters. */
export const looksLikeEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const toRecord = (r: { email: string; role: string; gmail_beta: boolean; spotify: boolean; note: string; invited_at: string | Date }): AllowedEmail => ({
  email: r.email,
  role: r.role === "owner" ? "owner" : "member",
  gmailBeta: r.gmail_beta,
  spotify: r.spotify,
  note: r.note,
  invitedAt: new Date(r.invited_at).toISOString(),
});

/** The entry for an address (role, Gmail and Spotify access), or null when it is not on the list. Used by sign-in, before anyone is known. */
export async function lookupAllowedEmail(db: Db, email: string): Promise<{ role: AllowedRole; gmailBeta: boolean; spotify: boolean } | null> {
  const address = normalizeEmail(email);
  if (!looksLikeEmail(address)) return null;
  const res = await db.execute(sql`select role, gmail_beta, spotify from nexus_allowed_email(${address})`);
  const row = res.rows[0] as { role: string; gmail_beta: boolean; spotify: boolean } | undefined;
  return row ? { role: row.role === "owner" ? "owner" : "member", gmailBeta: row.gmail_beta, spotify: row.spotify } : null;
}

/** Adds an address or updates it. Throws InvalidError for an address that is not one or a role that does not exist. */
export async function allowEmail(db: Db, input: { email: string; role?: AllowedRole; gmailBeta?: boolean; spotify?: boolean; note?: string }): Promise<void> {
  const email = normalizeEmail(input.email);
  if (!looksLikeEmail(email)) throw new InvalidError("email", "Địa chỉ email không hợp lệ.");
  const role = input.role ?? "member";
  if (role !== "owner" && role !== "member") throw new InvalidError("role", "Vai trò không hợp lệ.");
  const note = (input.note ?? "").trim().slice(0, 200);
  await db.execute(sql`select nexus_allow_email(${email}, ${role}, ${input.gmailBeta ?? false}, ${note}, ${input.spotify ?? false})`);
}

/** true when the address was on the list. Whoever already signed in keeps their data; only a new sign-in is refused. */
export async function removeAllowedEmail(db: Db, email: string): Promise<boolean> {
  const address = normalizeEmail(email);
  if (!looksLikeEmail(address)) return false;
  const res = await db.execute(sql`select nexus_disallow_email(${address}) as removed`);
  return (res.rows[0] as { removed: boolean }).removed === true;
}

export async function listAllowedEmails(db: Db): Promise<AllowedEmail[]> {
  const res = await db.execute(sql`select email, role, gmail_beta, spotify, note, invited_at from nexus_list_allowed_emails()`);
  return (res.rows as Parameters<typeof toRecord>[0][]).map(toRecord);
}
