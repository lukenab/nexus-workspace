import { importHabits } from "@/db/repos/habits";
import { dbOrUnavailable } from "@/lib/api/db";
import { importHabitsBody } from "@/lib/api/habit-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** Owner only: brings the habits of the owner's browser into their account, once, with their history (up to 100 a call). */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { habits } = await parseBody(req, importHabitsBody);
    return { habits: await importHabits(dbOrUnavailable(), userId, habits) };
  });
}
