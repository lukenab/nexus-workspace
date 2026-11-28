import { onboardUser } from "@/db/onboarding";
import { upsertUser } from "@/db/repos/users";
import type { Db } from "@/db/types";

/**
 * What happens in the database when someone signs in (after Google has said the address is verified): the person is created or
 * updated by email, their sample data is created the first time, and their `users.id` is returned for the token.
 */
export async function registerSignIn(db: Db, profile: { email: string; name?: string | null; picture?: string | null }): Promise<string> {
  const userId = await upsertUser(db, { email: profile.email, name: profile.name, image: profile.picture });
  await onboardUser(db, userId);
  return userId;
}
