import { describe, expect, it } from "vitest";
import { dayKeyInZone, DEFAULT_TZ, isValidTimeZone } from "@/lib/tz";

describe("time zones", () => {
  it("knows real zones and refuses nonsense", () => {
    expect(isValidTimeZone("Asia/Ho_Chi_Minh")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    for (const bad of ["", "Mars/Olympus", "Asia/Ho Chi Minh", "x".repeat(80), 5, null, undefined]) expect(isValidTimeZone(bad)).toBe(false);
  });
  it("uses Vietnam by default", () => {
    expect(DEFAULT_TZ).toBe("Asia/Ho_Chi_Minh");
    // 17:30 UTC on 25 Nov is already 00:30 on the 26th in Vietnam (UTC+7)
    expect(dayKeyInZone(new Date("2026-11-25T17:30:00Z"))).toBe("2026-11-26");
    expect(dayKeyInZone(new Date("2026-11-25T16:30:00Z"))).toBe("2026-11-25");
  });
  it("gives the day in the zone asked for", () => {
    const now = new Date("2026-11-25T23:30:00Z");
    expect(dayKeyInZone(now, "UTC")).toBe("2026-11-25");
    expect(dayKeyInZone(now, "Asia/Tokyo")).toBe("2026-11-26");
    expect(dayKeyInZone(now, "America/Los_Angeles")).toBe("2026-11-25");
  });
  it("starts the day at the boundary hour (4:00 for the streak)", () => {
    expect(dayKeyInZone(new Date("2026-11-25T20:30:00Z"), DEFAULT_TZ, 4)).toBe("2026-11-25"); // 03:30 on the 26th still counts as the 25th
    expect(dayKeyInZone(new Date("2026-11-25T21:00:00Z"), DEFAULT_TZ, 4)).toBe("2026-11-26"); // 04:00 sharp is the new day
  });
  it("falls back to Vietnam for an unknown zone instead of throwing", () => {
    expect(dayKeyInZone(new Date("2026-11-25T17:30:00Z"), "Mars/Olympus")).toBe("2026-11-26");
  });
  it("handles a month and a year change", () => {
    expect(dayKeyInZone(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
  });
});
