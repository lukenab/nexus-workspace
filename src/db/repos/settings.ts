import { eq } from "drizzle-orm";
import { InvalidError } from "@/db/errors";
import { userSettings } from "@/db/schema";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";
import { DEFAULT_TZ, isValidTimeZone } from "@/lib/tz";
import type { PlanOptionsDoc } from "@/types/plan-options";

export type SettingsRecord = { settings: Record<string, unknown>; quote: string; /** IANA time zone: what "today" means. */ tz: string };

export async function getSettings(db: Db, userId: string): Promise<SettingsRecord> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(userSettings).where(eq(userSettings.userId, userId));
    return row ? { settings: row.settings, quote: row.quote, tz: row.tz } : { settings: {}, quote: "", tz: DEFAULT_TZ };
  });
}

/** Saves the given parts (settings, quote and/or tz); the others are kept. A time zone the runtime does not know is an InvalidError. */
export async function saveSettings(db: Db, userId: string, patch: Partial<SettingsRecord>): Promise<SettingsRecord> {
  if (patch.tz !== undefined && !isValidTimeZone(patch.tz)) throw new InvalidError("tz", "Múi giờ không hợp lệ.");
  return withUser(db, userId, async (tx) => {
    const [row] = await tx
      .insert(userSettings)
      .values({ userId, settings: patch.settings ?? {}, quote: patch.quote ?? "", tz: patch.tz ?? DEFAULT_TZ })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          ...(patch.settings !== undefined ? { settings: patch.settings } : {}),
          ...(patch.quote !== undefined ? { quote: patch.quote } : {}),
          ...(patch.tz !== undefined ? { tz: patch.tz } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return { settings: row.settings, quote: row.quote, tz: row.tz };
  });
}

/** The statuses and priorities the person added to the built-in ones (nothing added: both lists empty). */
export async function getPlanOptions(db: Db, userId: string): Promise<PlanOptionsDoc> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select({ doc: userSettings.planOptions }).from(userSettings).where(eq(userSettings.userId, userId));
    return row?.doc ? { status: row.doc.status ?? [], prio: row.doc.prio ?? [] } : { status: [], prio: [] };
  });
}

/** Saves them as a whole (the other settings are kept). */
export async function savePlanOptions(db: Db, userId: string, doc: PlanOptionsDoc): Promise<PlanOptionsDoc> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx
      .insert(userSettings)
      .values({ userId, planOptions: doc })
      .onConflictDoUpdate({ target: userSettings.userId, set: { planOptions: doc, updatedAt: new Date() } })
      .returning({ doc: userSettings.planOptions });
    return row.doc;
  });
}
