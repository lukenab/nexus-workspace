"use client";

import { Analytics } from "@vercel/analytics/next";
import { analyticsUrl } from "@/lib/analytics";

/** Vercel Web Analytics: page views without cookies. Each one is cut down to the path (lib/analytics.ts) before it leaves the browser. */
export function VisitAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = analyticsUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
