import { and, eq, isNull } from "drizzle-orm";
import { streakState, userSettings, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";
import { DEFAULT_QUOTE } from "@/config/plan";

/**
 * First sign-in of a person: marks them as set up and creates their empty rows (the streak, and the settings with the
 * default quote and time zone). Nobody gets sample tasks, notes, habits or subjects: a new person starts with empty
 * screens that say how to begin. (Sample data for development is in db/dev-seed.ts and never runs in production.)
 * `users.onboarded_at` is claimed first in the same transaction (an UPDATE that only matches while it is still null), so
 * two sign-ins at once cannot do it twice. Returns true when it was done now, false when it had already been done.
 */
export async function onboardUser(db: Db, userId: string, now: Date = new Date()): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const claimed = await tx
      .update(users)
      .set({ onboardedAt: now })
      .where(and(eq(users.id, userId), isNull(users.onboardedAt)))
      .returning({ id: users.id });
    if (!claimed.length) return false;
    await tx.insert(streakState).values({ userId }).onConflictDoNothing();
    await tx.insert(userSettings).values({ userId, quote: DEFAULT_QUOTE.text }).onConflictDoNothing();
    return true;
  });
}
