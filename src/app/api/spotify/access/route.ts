import { apiRoute } from "@/lib/api/route";
import { spotifyAccess } from "@/lib/spotify/access";

/** Whether the person may use Spotify (the owner switches it on per person on the admin page): `{ allowed }`, so the page can say so before offering to connect. */
export function GET(req: Request) {
  return apiRoute(req, {}, async () => ({ allowed: (await spotifyAccess()) === "ok" }));
}
