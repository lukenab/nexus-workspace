import { z } from "zod";
import { revokeShares } from "@/db/repos/shares";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const body = z.object({ ids: z.array(z.uuid()).min(1).max(100) });

/** The owner takes back several of the things they sent at once (at most 100). Answers how many were taken back: the ones that are not theirs or were answered already are left alone and not counted. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { ids } = await parseBody(req, body);
    return { revoked: await revokeShares(dbOrUnavailable(), userId, ids) };
  });
}
