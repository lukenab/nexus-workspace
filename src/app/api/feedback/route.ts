import { z } from "zod";
import { addFeedback, FEEDBACK_MAX } from "@/db/repos/feedback";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

const body = z.object({
  message: z.string().trim().min(1, { message: "Hãy viết vài dòng trước khi gửi." }).max(FEEDBACK_MAX, { message: `Tối đa ${FEEDBACK_MAX} ký tự.` }),
  page: z.string().max(200).optional(),
});

/** "Feedback Nexus": saves what the person wrote for the owner of the project. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, bucket: "feedback" }, async ({ userId }) => {
    await addFeedback(dbOrUnavailable(), userId, await parseBody(req, body));
    return { ok: true };
  });
}
