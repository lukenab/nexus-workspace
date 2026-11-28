"use client";

import { Analytics } from "@vercel/analytics/next";
import { COUNT_ROUTE_CHANGES, createAnalyticsFilter, readAnalyticsChoice } from "@/lib/analytics";

// One per page load (this module is evaluated once per load), so the filter knows which page view is the first.
const beforeSend = createAnalyticsFilter({ excluded: () => readAnalyticsChoice() === "off", countRouteChanges: COUNT_ROUTE_CHANGES });

/**
 * Vercel Web Analytics: page views without cookies. Each one is cut down to the path, a browser the owner excluded sends nothing, and
 * the clicks between pages inside the app are not counted (lib/analytics.ts).
 */
export function VisitAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
