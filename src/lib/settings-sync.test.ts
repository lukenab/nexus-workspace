import { describe, expect, it } from "vitest";
import { SCENE_NAMES } from "@/config/scenes";
import { cleanSettings, settingsBody } from "@/lib/api/settings-schemas";
import { ACCOUNT_KEYS, accountOf, DEVICE_KEYS, isNoSettings, sameAccount } from "@/lib/settings-sync";
import { DEFAULT_ACCOUNT, DEFAULT_SETTINGS } from "@/stores/settings-store";

describe("which settings follow the person", () => {
  it("every setting is either the account's or the device's, never both and never neither", () => {
    const all = Object.keys(DEFAULT_SETTINGS).sort();
    expect([...ACCOUNT_KEYS, ...DEVICE_KEYS].sort()).toEqual(all);
    expect(ACCOUNT_KEYS.filter((k) => (DEVICE_KEYS as readonly string[]).includes(k))).toEqual([]);
  });
  it("the device keeps what depends on it: scenes that move on a phone, notices of the system", () => {
    expect([...DEVICE_KEYS].sort()).toEqual(["desktopNotify", "mobileMotion"]);
  });
  it("the server takes exactly the keys of the account", () => {
    expect(Object.keys(settingsBody.shape).sort()).toEqual([...ACCOUNT_KEYS].sort());
  });
  it("the defaults of the account are valid for the server", () => {
    expect(settingsBody.safeParse(DEFAULT_ACCOUNT).success).toBe(true);
  });
});

describe("the account part of the settings", () => {
  it("is cut out in a fixed order, so two can be compared", () => {
    const a = accountOf({ ...DEFAULT_ACCOUNT });
    expect(Object.keys(a)).toEqual([...ACCOUNT_KEYS]);
    expect(sameAccount(a, { ...DEFAULT_ACCOUNT })).toBe(true);
    expect(sameAccount(a, { ...DEFAULT_ACCOUNT, scene: "hoguom" })).toBe(false);
    expect(sameAccount(null, a)).toBe(false);
    expect(sameAccount(a, null)).toBe(false);
  });
  it("leaves the settings of the device out", () => {
    const withDevice = { ...DEFAULT_SETTINGS, mobileMotion: true, desktopNotify: true };
    expect("mobileMotion" in accountOf(withDevice)).toBe(false);
    expect("desktopNotify" in accountOf(withDevice)).toBe(false);
  });
  it("nothing set yet is `{}`", () => {
    expect(isNoSettings({})).toBe(true);
    expect(isNoSettings({ scene: "saigon" })).toBe(false);
  });
});

describe("what the server accepts", () => {
  const ok = (v: unknown) => settingsBody.safeParse(v).success;
  it("takes the values the app can have", () => {
    expect(ok({ themeMode: "auto", scene: "hoguom", level: 4, veil: 0.7, blur: 12, remindAt: "07:00", quietFrom: "22:00", remindBefore: 10_080, learnNew: 0, learnReview: 300, chime: false })).toBe(true);
    for (const scene of SCENE_NAMES) expect(ok({ scene })).toBe(true);
    expect(ok({})).toBe(true);
  });
  it("refuses a value that does not fit", () => {
    for (const bad of [{ themeMode: "sepia" }, { scene: "paris" }, { level: 5 }, { level: 1.5 }, { veil: 0.9 }, { blur: -1 }, { remindAt: "7:00" }, { quietTo: "24:00" }, { remindBefore: -1 }, { learnNew: 1001 }, { chime: "yes" }]) expect(ok(bad)).toBe(false);
  });
  it("leaves out a key that is not the account's, without refusing the rest", () => {
    expect(settingsBody.safeParse({ scene: "saigon-tidy" }).success).toBe(true);
    const r = settingsBody.safeParse({ scene: "saigon", mobileMotion: true, somethingNew: 1 });
    expect(r.success && r.data).toEqual({ scene: "saigon" });
  });
  it("what was stored is cleaned key by key: one bad value never loses the others", () => {
    expect(cleanSettings({ scene: "saigon", level: 99, themeMode: "dark", mobileMotion: true, remindAt: "not a time" })).toEqual({ scene: "saigon", themeMode: "dark" });
    expect(cleanSettings({ scene: "saigon-tidy", level: 2 })).toEqual({ scene: "saigon-tidy", level: 2 });
    expect(cleanSettings({ scene: "saigon-old" })).toEqual({});
    expect(cleanSettings({})).toEqual({});
  });
});
