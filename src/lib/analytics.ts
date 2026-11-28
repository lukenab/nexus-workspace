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
