import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { databaseConfigured, getDb } from "@/db/client";
import { registerSignIn } from "@/db/sign-in";
import { canSignIn } from "@/lib/auth/sign-in-policy";

/**
 * Auth.js (next-auth v5): Google sign-in, JWT session in a cookie.
 * Reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment itself.
 * Anybody with a verified Google address may sign in (lib/auth/sign-in-policy.ts); an unverified one lands on /login?error=AccessDenied.
 * With DATABASE_URL set, signing in also creates or updates the person in `users`, sets up their sample data the
 * first time, and puts `users.id` in the token and the session (see lib/auth/require-user.ts).
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    signIn: ({ profile }) => canSignIn({ email: profile?.email, verified: profile?.email_verified }),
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
