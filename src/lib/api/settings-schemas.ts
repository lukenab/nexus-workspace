import { z } from "zod";
import { SCENE_NAMES } from "@/config/scenes";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Giờ không hợp lệ." });
const count = z.number().int().min(0).max(1000);

/**
 * The settings that follow a person to any device (lib/settings-sync.ts has the list and says which ones stay with the device). Every key is optional so an older or newer
 * browser can send what it knows; a key that is not here (a setting of the device, or one a later version adds) is left out, never saved. Saved as a whole.
 */
export const settingsBody = z
  .object({
    themeMode: z.enum(["light", "dark", "auto"]),
    scene: z.enum(SCENE_NAMES as unknown as [string, ...string[]]),
    level: z.number().int().min(0).max(4),
    calmAtWork: z.boolean(),
    veil: z.number().min(0).max(0.7),
    blur: z.number().min(0).max(12),
    remindAt: time,
    remindBefore: z.number().int().min(0).max(10_080),
    chime: z.boolean(),
    remindOn: z.boolean(),
    quietOn: z.boolean(),
    quietFrom: time,
    quietTo: time,
    digestOn: z.boolean(),
    learnNew: count,
    learnReview: count,
  })
  .partial();

export type SettingsDoc = z.infer<typeof settingsBody>;

/** What the database holds as the settings of a person, with every key that is not valid (or not known) left out one by one: one bad value never loses the others. */
export function cleanSettings(raw: Record<string, unknown>): SettingsDoc {
  const out: Record<string, unknown> = {};
  for (const [key, rule] of Object.entries(settingsBody.shape)) {
    const r = rule.safeParse(raw[key]);
    if (r.success && r.data !== undefined) out[key] = r.data;
  }
  return out as SettingsDoc;
}
