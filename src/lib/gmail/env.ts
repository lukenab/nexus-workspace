/** What the Gmail connection needs from the environment (all server side). */
export type GmailEnv = {
  clientId: string;
  clientSecret: string;
  /** Where Google sends the person back: must be registered on the OAuth client (docs/database.md, README). */
  redirectUri: string;
  /** 32 random bytes, base64: encrypts the refresh token. */
  tokenKey: string;
  /** Signs the OAuth state. */
  authSecret: string;
};

/**
 * The Gmail settings, or null when anything is missing (then Hộp thư stays on its preview). It also needs
 * DATABASE_URL, because connections and emails live in the database.
 */
export function gmailEnv(env: Record<string, string | undefined> = process.env): GmailEnv | null {
  // GMAIL_ENABLED=false switches Gmail off whatever else is set (the trial can be closed with one variable).
  if (env.GMAIL_ENABLED?.trim().toLowerCase() === "false") return null;
  const { AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, GMAIL_REDIRECT_URI, GMAIL_TOKEN_KEY, AUTH_SECRET, DATABASE_URL } = env;
  if (!AUTH_GOOGLE_ID || !AUTH_GOOGLE_SECRET || !GMAIL_REDIRECT_URI || !GMAIL_TOKEN_KEY || !AUTH_SECRET || !DATABASE_URL) return null;
  return { clientId: AUTH_GOOGLE_ID, clientSecret: AUTH_GOOGLE_SECRET, redirectUri: GMAIL_REDIRECT_URI, tokenKey: GMAIL_TOKEN_KEY, authSecret: AUTH_SECRET };
}

export const gmailConfigured = (env: Record<string, string | undefined> = process.env): boolean => gmailEnv(env) !== null;
