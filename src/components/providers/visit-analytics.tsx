"use client";

import { Analytics } from "@vercel/analytics/next";
import { COUNT_ROUTE_CHANGES, analyticsExcluded, createAnalyticsFilter } from "@/lib/analytics";

// One per page load (this module is evaluated once per load), so the filter knows which page view is the first.
const beforeSend = createAnalyticsFilter({ excluded: () => analyticsExcluded(), countRouteChanges: COUNT_ROUTE_CHANGES });

/**
 * Vercel Web Analytics: page views without cookies. Each one is cut down to the path, and a browser the owner has used sends nothing
 * (it is marked when the owner is signed in, see the sidebar). Whether the clicks between pages count is COUNT_ROUTE_CHANGES (lib/analytics.ts).
 */
export function VisitAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
