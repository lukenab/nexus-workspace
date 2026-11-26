import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { databaseConfigured, getDb } from "@/db/client";
import { registerSignIn } from "@/db/sign-in";
import { lookupAllowedEmail } from "@/db/repos/allowed-emails";
import { captureError } from "@/lib/observability";
import { decideSignIn } from "@/lib/auth/sign-in-policy";

/**
 * Auth.js (next-auth v5): Google sign-in, JWT session in a cookie.
 * Reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment itself.
 * Only the addresses in ALLOWED_EMAILS get in; anyone else lands on /login?error=AccessDenied.
 * With DATABASE_URL set, signing in also creates or updates the person in `users`, sets up their sample data the
 * first time, and puts `users.id` in the token and the session (see lib/auth/require-user.ts).
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    // Who may sign in: lib/auth/sign-in-policy.ts (owner, SIGNUP_MODE, the allowed_emails table, the legacy ALLOWED_EMAILS list).
    signIn: async ({ profile }) => {
      const lookup = databaseConfigured()
        ? async (email: string) => {
            try {
              return await lookupAllowedEmail(getDb(), email);
            } catch (error) {
              captureError(error, { where: "sign-in lookup" }); // the policy turns the failure into "refused"
              throw error;
            }
          }
        : null;
      return (await decideSignIn({ email: profile?.email, verified: profile?.email_verified }, process.env, lookup)).allowed;
    },
    // `account` is only present at the moment of signing in: that is when the person is looked up (once per sign-in).
    async jwt({ token, account, profile }) {
      if (account && profile?.email && databaseConfigured()) {
        token.userId = await registerSignIn(getDb(), { email: profile.email, name: profile.name, picture: profile.picture });
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.userId === "string") session.user.id = token.userId;
      return session;
    },
  },
});
