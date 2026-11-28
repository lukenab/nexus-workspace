/** What a page view may say about the page: the path only. Never the query (it can hold a task or note id) or the fragment. */
export function analyticsUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  // the owner's page and the API are nobody's visit to count
  if (url.pathname === "/admin" || url.pathname.startsWith("/api/")) return null;
  return `${url.origin}${url.pathname}`;
}

/** Page views are counted only on Vercel (the script is served there) and can be switched off with WEB_ANALYTICS=false. */
export const analyticsEnabled = (env: Record<string, string | undefined> = process.env): boolean => Boolean(env.VERCEL) && env.WEB_ANALYTICS?.trim().toLowerCase() !== "false";

/**
 * Does each click between pages inside the app count as a page view (true: so the numbers say which pages are used most), or only the
 * page that was opened (false: a load, a reload, a link from elsewhere)?
 */
export const COUNT_ROUTE_CHANGES = true;

/** In a browser the owner uses, localStorage[ANALYTICS_OFF_KEY] is "1": what it does is not counted. */
export const ANALYTICS_OFF_KEY = "nx-analytics-off";

export function analyticsExcluded(): boolean {
  try {
    return window.localStorage.getItem(ANALYTICS_OFF_KEY) === "1";
  } catch {
    return false; // storage blocked: counted like any visit
  }
}

/** Marks this browser as the owner's, for good: there is no switch, clearing the site data of the browser is what undoes it. */
export function excludeThisBrowser() {
  try {
    window.localStorage.setItem(ANALYTICS_OFF_KEY, "1");
  } catch {
    /* storage blocked: it cannot be kept */
  }
}

/**
 * The function given to <Analytics beforeSend>: what leaves the browser. Nothing from a browser that was excluded; only the path;
 * nothing for the admin page or the API; and, unless `countRouteChanges`, only the first page view since the page was loaded (the
 * ones Next.js sends for each click inside the app are dropped, so a person who opens the site and uses it for an hour is one view).
 * Each call of the factory starts a new "page load".
 */
export function createAnalyticsFilter(options: { excluded: () => boolean; countRouteChanges: boolean }) {
  let loaded = false;
  return <E extends { type: string; url: string }>(event: E): E | null => {
    if (options.excluded()) return null;
    const url = analyticsUrl(event.url);
    if (!url) return null;
    if (event.type === "pageview" && !options.countRouteChanges) {
      if (loaded) return null;
      loaded = true;
    }
    return { ...event, url };
  };
}
