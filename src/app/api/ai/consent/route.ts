import { consent } from "@/lib/ai/service";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** The person agrees that what they send (a document, a card) goes to the AI service to make cards. Asked once. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    await consent(dbOrUnavailable(), userId);
    return { ok: true };
  });
}
