import { describe, expect, it } from "vitest";
import { analyticsEnabled, analyticsUrl } from "@/lib/analytics";

describe("analyticsUrl", () => {
  it("keeps the path and drops the query and the fragment", () => {
    expect(analyticsUrl("https://nexus.test/plan?task=3f2a&x=1#top")).toBe("https://nexus.test/plan");
    expect(analyticsUrl("https://nexus.test/")).toBe("https://nexus.test/");
  });
  it("skips the admin page and the API, and anything that is not an address", () => {
    expect(analyticsUrl("https://nexus.test/admin")).toBeNull();
    expect(analyticsUrl("https://nexus.test/api/me")).toBeNull();
    expect(analyticsUrl("not a url")).toBeNull();
  });
});

describe("analyticsEnabled", () => {
  it("is on only on Vercel, and WEB_ANALYTICS=false turns it off", () => {
    expect(analyticsEnabled({})).toBe(false);
    expect(analyticsEnabled({ VERCEL: "1" })).toBe(true);
    expect(analyticsEnabled({ VERCEL: "1", WEB_ANALYTICS: "false" })).toBe(false);
    expect(analyticsEnabled({ VERCEL: "1", WEB_ANALYTICS: "true" })).toBe(true);
  });
});
