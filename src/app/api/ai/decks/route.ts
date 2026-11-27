import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { AI_COUNTS, AI_FOCUS_MAX, AI_PAGE_MAX, AI_TEXT_MAX } from "@/config/ai";
import { getAiProvider } from "@/lib/ai/provider";
import { aiObjectStore, runDeckJob, startDeckJob } from "@/lib/ai/service";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { captureError } from "@/lib/observability";

/** The work goes on after the answer is sent, for as long as the platform allows. */
export const maxDuration = 300;

const common = {
  kind: z.enum(["cards", "quiz"]),
  count: z.number().int().refine((n) => (AI_COUNTS as readonly number[]).includes(n), { message: "Số lượng không hợp lệ." }),
  focus: z.string().trim().max(AI_FOCUS_MAX).optional(),
};
/** Cards from a document of the person's, or from text (pasted, or a note): one of the two. */
const body = z.union([
  z.object({
    documentId: z.uuid(),
    ...common,
    pages: z
      .object({ from: z.number().int().min(1).max(AI_PAGE_MAX), to: z.number().int().min(1).max(AI_PAGE_MAX) })
      .refine((p) => p.from <= p.to, { message: "Khoảng trang không hợp lệ." })
      .optional(),
  }),
  z.object({ text: z.string().max(AI_TEXT_MAX * 2), name: z.string().trim().max(80).optional(), ...common }),
]);

/**
 * Starts making a deck from one of the person's documents: checks everything, takes a use, makes the job and answers 202 at once;
 * the browser then asks /api/ai/jobs/:id. The work runs after the answer (`after`).
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, bucket: "ai" }, async ({ userId }) => {
    const input = await parseBody(req, body);
    const job = await startDeckJob(dbOrUnavailable(), userId, input);
    const provider = getAiProvider();
    const store = aiObjectStore();
    const text = "text" in input ? input.text : undefined;
    after(() => runDeckJob(getDb(), store, provider, userId, job.id, text).catch((error) => captureError(error, { where: "ai after" })));
    return Response.json({ job }, { status: 202 });
  });
}
