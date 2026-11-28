import { describe, expect, it } from "vitest";
import { analyticsEnabled, analyticsUrl, createAnalyticsFilter } from "@/lib/analytics";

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

const view = (path: string) => ({ type: "pageview" as const, url: `https://nexus.test${path}` });

describe("createAnalyticsFilter", () => {
  it("sends nothing from a browser that was excluded, and starts again when it is not", () => {
    let excluded = true;
    const send = createAnalyticsFilter({ excluded: () => excluded, countRouteChanges: true });
    expect(send(view("/plan"))).toBeNull();
    excluded = false;
    expect(send(view("/plan"))).toEqual(view("/plan"));
  });
  it("counts the first page view of a load and drops the clicks between pages that follow", () => {
    const send = createAnalyticsFilter({ excluded: () => false, countRouteChanges: false });
    expect(send(view("/login?error=x"))).toEqual(view("/login"));
    expect(send(view("/plan"))).toBeNull();
    expect(send(view("/note?note=3f2a"))).toBeNull();
  });
  it("a new load (a new filter) counts its first view again", () => {
    const first = createAnalyticsFilter({ excluded: () => false, countRouteChanges: false });
    const second = createAnalyticsFilter({ excluded: () => false, countRouteChanges: false });
    expect(first(view("/"))).not.toBeNull();
    expect(second(view("/"))).not.toBeNull();
  });
  it("counts every page view when route changes are on, and never the admin page or the API", () => {
    const send = createAnalyticsFilter({ excluded: () => false, countRouteChanges: true });
    expect(send(view("/plan"))).not.toBeNull();
    expect(send(view("/note"))).not.toBeNull();
    expect(send(view("/admin"))).toBeNull();
    expect(send(view("/api/me"))).toBeNull();
  });
  it("a skipped page (the admin page) does not use up the first view of the load", () => {
    const send = createAnalyticsFilter({ excluded: () => false, countRouteChanges: false });
    expect(send(view("/admin"))).toBeNull();
    expect(send(view("/plan"))).not.toBeNull();
  });
  it("custom events are not page views: they are not dropped for being later", () => {
    const send = createAnalyticsFilter({ excluded: () => false, countRouteChanges: false });
    send(view("/"));
    expect(send({ type: "event" as const, url: "https://nexus.test/plan" })).not.toBeNull();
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
