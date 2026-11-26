import { z } from "zod";
import { importSubjects } from "@/db/repos/subjects";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const body = z.object({
  items: z.array(z.object({ name: z.string().max(200), color: z.string().max(16).optional(), archived: z.boolean().optional() })).max(200),
});

/**
 * Brings the subjects a browser made before they lived on the server into the person's account (once per browser). A name the
 * person already has is not made again: its id comes back, so calling this twice makes no copies.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { items } = await parseBody(req, body);
    return { subjects: await importSubjects(dbOrUnavailable(), userId, items) };
  });
}
