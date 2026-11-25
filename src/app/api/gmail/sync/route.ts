import { gmailRoute, json } from "@/lib/gmail/route";
import { SYNC_MIN_GAP_MS, syncGmail } from "@/lib/gmail/service";

/**
 * Fetches the latest 10 emails. `?auto=1` is the call made when Hộp thư opens: the server only calls Gmail if the last good
 * sync is older than 15 minutes. At most one sync per person every 15 seconds (429). The body always has the new state.
 */
export async function POST(req: Request) {
  return gmailRoute(req, { mutates: true }, async ({ deps }) => {
    const auto = new URL(req.url).searchParams.get("auto") === "1";
    const result = await syncGmail(deps, { auto });
    if (result.outcome === "rate_limited") return json(result, 429, { "Retry-After": String(Math.ceil(SYNC_MIN_GAP_MS / 1000)) });
    if (result.outcome === "unavailable") return json(result, 502);
    return json(result);
  });
}
