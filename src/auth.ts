import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowedEmail } from "@/lib/auth-allowlist";

/**
 * Auth.js (next-auth v5): Google sign-in, JWT session in a cookie, no database.
 * Reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment itself.
 * Only the addresses in ALLOWED_EMAILS get in; anyone else lands on /login?error=AccessDenied.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    signIn: ({ profile }) => profile?.email_verified === true && isAllowedEmail(profile.email, process.env.ALLOWED_EMAILS),
  },
});
