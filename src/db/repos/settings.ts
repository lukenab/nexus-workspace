import { eq } from "drizzle-orm";
import { userSettings } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";

export type SettingsRecord = { settings: Record<string, unknown>; quote: string };

export async function getSettings(db: Db, userId: string): Promise<SettingsRecord> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(userSettings).where(eq(userSettings.userId, userId));
    return row ? { settings: row.settings, quote: row.quote } : { settings: {}, quote: "" };
  });
}

/** Saves the given parts (settings and/or quote); the other part is kept. */
export async function saveSettings(db: Db, userId: string, patch: Partial<SettingsRecord>): Promise<SettingsRecord> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx
      .insert(userSettings)
      .values({ userId, settings: patch.settings ?? {}, quote: patch.quote ?? "" })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: { ...(patch.settings !== undefined ? { settings: patch.settings } : {}), ...(patch.quote !== undefined ? { quote: patch.quote } : {}), updatedAt: new Date() },
      })
      .returning();
    return { settings: row.settings, quote: row.quote };
  });
}
