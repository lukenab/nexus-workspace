import type { SettingsState } from "@/stores/settings-store";

/**
 * Which settings belong to the person's account (they follow them to any device) and which belong to the device (they stay where they were set).
 * The theme, the scene and the rest of how the app looks and tells things are the person's; whether a scene moves on a phone and whether this browser may show
 * notices of the system depend on the device, so they are not sent. `lib/api/settings-schemas.ts` takes exactly these keys (`lib/settings-sync.test.ts` checks it).
 */
export const ACCOUNT_KEYS = [
  "themeMode",
  "scene",
  "level",
  "calmAtWork",
  "veil",
  "blur",
  "remindAt",
  "remindBefore",
  "chime",
  "remindOn",
  "quietOn",
  "quietFrom",
  "quietTo",
  "digestOn",
  "learnNew",
  "learnReview",
] as const;
export const DEVICE_KEYS = ["mobileMotion", "desktopNotify"] as const;

export type AccountKey = (typeof ACCOUNT_KEYS)[number];
export type AccountSettings = Pick<SettingsState, AccountKey>;

/** The account part of the settings, in a fixed order (so two of them can be compared as text). */
export const accountOf = (s: AccountSettings): AccountSettings => Object.fromEntries(ACCOUNT_KEYS.map((k) => [k, s[k]])) as AccountSettings;

export const sameAccount = (a: AccountSettings | null, b: AccountSettings | null): boolean => !!a && !!b && JSON.stringify(accountOf(a)) === JSON.stringify(accountOf(b));

/** The server holds nothing yet (a person who never changed a setting on any device). */
export const isNoSettings = (s: Partial<AccountSettings>): boolean => ACCOUNT_KEYS.every((k) => s[k] === undefined);
