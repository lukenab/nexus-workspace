import { deviceTasks } from "@/db/repos/device-keys";
import { getSettings } from "@/db/repos/settings";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { cleanSettings } from "@/lib/api/settings-schemas";

/**
 * What Mavis (the owner's desk assistant) needs to remind: the tasks with a day that are still to do, and the owner's reminder settings (a setting left out has never been changed).
 * With the key of Cài đặt → Tài khoản → Mavis (`Authorization: Bearer nxm_…`), no session; read only. The days and hours are the ones on the person's wall clock, in `tz`.
 */
export function GET(req: Request) {
  return apiRoute(req, { device: true }, async ({ userId }) => {
    const db = dbOrUnavailable();
    const [tasks, saved] = await Promise.all([deviceTasks(db, userId), getSettings(db, userId)]);
    const { remindOn, remindBefore, remindAt, quietOn, quietFrom, quietTo } = cleanSettings(saved.settings);
    return { tasks, tz: saved.tz, settings: { remindOn, remindBefore, remindAt, quietOn, quietFrom, quietTo } };
  });
}
