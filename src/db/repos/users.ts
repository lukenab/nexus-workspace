import { eq, sql } from "drizzle-orm";
import { users } from "@/db/schema";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";

export type UserRecord = { id: string; email: string; name: string | null; image: string | null; onboardedAt: Date | null };

/**
 * Creates or updates the person for an email and returns their id. Runs at sign-in, before any user id is known,
 * through the one database function that may insert into `users` (it runs as the table owner).
 */
export async function upsertUser(db: Db, input: { email: string; name?: string | null; image?: string | null }): Promise<string> {
  const email = input.email.trim().toLowerCase();
  if (!email) throw new Error("upsertUser needs an email");
  const result = await db.execute(sql`select nexus_upsert_user(${email}, ${input.name ?? null}, ${input.image ?? null}) as id`);
  const id = (result.rows[0] as { id?: string } | undefined)?.id;
  if (!isUuid(id)) throw new Error("upsertUser did not return an id");
  return id;
}

/**
 * Notes that the person opened the app, for the numbers of the admin page: "last seen". At most one write an hour per person
 * (the condition is in the statement, so a busy person costs one cheap read), and the only thing kept is the time.
 */
export async function touchLastSeen(db: Db, userId: string): Promise<void> {
  await withUser(db, userId, (tx) =>
    tx.update(users).set({ lastSeenAt: sql`now()` }).where(sql`${users.id} = ${userId} and (${users.lastSeenAt} is null or ${users.lastSeenAt} < now() - interval '1 hour')`),
  );
}

/** The signed-in person's own row (a person cannot read anybody else's). */
export async function getUser(db: Db, userId: string): Promise<UserRecord | null> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx
      .select({ id: users.id, email: users.email, name: users.name, image: users.image, onboardedAt: users.onboardedAt })
      .from(users)
      .where(eq(users.id, userId));
    return row ?? null;
  });
}
