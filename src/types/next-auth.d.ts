import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    /** `users.id` from the database; absent while DATABASE_URL is not set. */
    user: { id?: string } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
  }
}
