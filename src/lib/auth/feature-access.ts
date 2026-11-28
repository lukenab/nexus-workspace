import { lookupAllowedEmail } from "@/db/repos/allowed-emails";
import type { Db } from "@/db/types";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";

/** What a person may use beyond the basics. The owner of the project may use everything; anybody else what the owner switched on for them (admin page). */
export type FeatureAccess = { gmail: boolean; spotify: boolean };

export const ALL_FEATURES: FeatureAccess = { gmail: true, spotify: true };
export const NO_FEATURES: FeatureAccess = { gmail: false, spotify: false };

/** Never "allowed" on a failure: when the list cannot be read, nobody but the owner has anything. */
export async function featureAccessOf(db: Db, email: string | null | undefined): Promise<FeatureAccess> {
  if (!email) return NO_FEATURES;
  if (isOwnerEmail(email, process.env)) return ALL_FEATURES;
  try {
    const entry = await lookupAllowedEmail(db, email);
    return entry ? { gmail: entry.gmailBeta, spotify: entry.spotify } : NO_FEATURES;
  } catch {
    return NO_FEATURES;
  }
}
