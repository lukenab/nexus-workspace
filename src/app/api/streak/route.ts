import { getStreakVersion, saveStreak } from "@/db/repos/streak";
import { dbOrUnavailable } from "@/lib/api/db";
import { streakBody } from "@/lib/api/habit-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** The person's streak and when it was last saved (`updatedAt` is null before the first save). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => getStreakVersion(dbOrUnavailable(), userId));
}

/** Saves the streak as the browser computed it (one row per person; the last save wins). */
export function PUT(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const state = await parseBody(req, streakBody);
    return { updatedAt: await saveStreak(dbOrUnavailable(), userId, state) };
  });
}
