/**
 * Sample data for one person, for development only:
 *   DATABASE_URL=… npm run db:seed -- you@example.com
 * The person must already exist (sign in once). Refuses to run when NODE_ENV is "production".
 */
import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { seedDevData } from "@/db/dev-seed";
import { withUser } from "@/db/with-user";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("db:seed is for development only.");
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run db:seed -- you@example.com");
  const db = getDb();
  // The app role can only see rows of the person set in app.user_id, and finding that id needs the person's own row... which
  // is what the sign-in function returns.
  const res = await db.execute(sql`select nexus_upsert_user(${email}, null, null) as id`);
  const userId = (res.rows[0] as { id: string }).id;
  await withUser(db, userId, async () => undefined);
  await seedDevData(db, userId);
  console.log("Sample data added.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
