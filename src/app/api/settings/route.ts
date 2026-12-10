import { getSettings, saveSettings } from "@/db/repos/settings";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { cleanSettings, settingsBody } from "@/lib/api/settings-schemas";

/** The settings of the person that follow them to any device (the theme, the scene, the reminders…): `{ settings }`, with only the keys they have set. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ settings: cleanSettings((await getSettings(dbOrUnavailable(), userId)).settings) }));
}

/** Saves them as a whole (the last save wins). 422 for a value that does not fit; a key that is not one of these is left out. The quote and the time zone are not touched. */
export function PUT(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const body = await parseBody(req, settingsBody);
    const saved = await saveSettings(dbOrUnavailable(), userId, { settings: body });
    return { settings: cleanSettings(saved.settings) };
  });
}
