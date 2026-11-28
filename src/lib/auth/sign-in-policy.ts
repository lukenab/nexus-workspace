import { parseAllowlist } from "@/lib/auth-allowlist";

/**
 * Who may sign in, one place, no framework: `decideSignIn` is called by the `signIn` callback of Auth.js.
 *
 *  1. The Google address must be verified.
 *  2. OWNER_EMAIL always gets in.
 *  3. SIGNUP_MODE=open lets in anyone with a verified Google account; anything else ("invite", the default) is invite only.
 *  4. Invite only: the address must be on the guest list (the allowed_emails table) or, for the time being, in the old
 *     ALLOWED_EMAILS variable (kept so a deployment that already uses it is not locked out when this ships).
 *
 * The lookup is the database; it is null when there is no database (local development), and then only 2 to 4's variable apply.
 * If the lookup fails, nobody is let in on its account: the answer is "refused", never "allowed".
 */
/** The variables it reads: OWNER_EMAIL, SIGNUP_MODE and ALLOWED_EMAILS (process.env fits). */
export type SignInEnv = Record<string, string | undefined>;
export type SignInReason = "unverified" | "owner" | "open" | "listed" | "legacy-list" | "not-invited" | "lookup-failed";
export type Lookup = (email: string) => Promise<{ role: "owner" | "member"; gmailBeta: boolean; spotify: boolean } | null>;

export const signupMode = (env: SignInEnv): "invite" | "open" => (env.SIGNUP_MODE?.trim().toLowerCase() === "open" ? "open" : "invite");

const clean = (email: string | null | undefined) => email?.trim().toLowerCase() ?? "";

/** Is this the owner of the project (OWNER_EMAIL)? */
export const isOwnerEmail = (email: string | null | undefined, env: SignInEnv): boolean => {
  const owner = clean(env.OWNER_EMAIL);
  return owner !== "" && clean(email) === owner;
};

export async function decideSignIn(
  input: { email: string | null | undefined; verified: boolean | null | undefined },
  env: SignInEnv,
  lookup: Lookup | null,
): Promise<{ allowed: boolean; reason: SignInReason }> {
  const email = clean(input.email);
  if (!email || input.verified !== true) return { allowed: false, reason: "unverified" };
  if (isOwnerEmail(email, env)) return { allowed: true, reason: "owner" };
  if (signupMode(env) === "open") return { allowed: true, reason: "open" };
  if (parseAllowlist(env.ALLOWED_EMAILS).includes(email)) return { allowed: true, reason: "legacy-list" };
  if (!lookup) return { allowed: false, reason: "not-invited" };
  try {
    return (await lookup(email)) ? { allowed: true, reason: "listed" } : { allowed: false, reason: "not-invited" };
  } catch {
    return { allowed: false, reason: "lookup-failed" };
  }
}
