import { readyImageKeys } from "@/db/repos/item-images";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { getObjectStore } from "@/lib/object-store";

const MAX_IDS = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Signed addresses (valid for 5 minutes) to show pictures of questions: `?ids=<id>,<id>,…` (at most 100). A picture that is not the person's, or
 * is not ready, is left out of the answer (`urls` has only the ones that can be shown), so nothing says whether somebody else has it.
 */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const ids = [...new Set((new URL(req.url).searchParams.get("ids") ?? "").split(",").map((x) => x.trim()).filter(Boolean))];
    if (ids.length > MAX_IDS || ids.some((x) => !UUID.test(x))) throw new ApiError("validation", "Danh sách hình không hợp lệ.", { ids: "Danh sách hình không hợp lệ." });
    const keys = await readyImageKeys(dbOrUnavailable(), userId, ids);
    if (keys.size === 0) return { urls: {} };
    const store = getObjectStore();
    const urls: Record<string, string> = {};
    await Promise.all([...keys].map(async ([id, key]) => void (urls[id] = await store.presignView(key))));
    return { urls };
  });
}
