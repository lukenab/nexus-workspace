import { explainAsk } from "@/lib/ai/explain";
import { getAiProvider } from "@/lib/ai/provider";
import { explainCard } from "@/lib/ai/service";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** "Giải thích thêm": one card explained. Only the text of the card is sent to the AI service, never a document. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, bucket: "ai" }, async ({ userId }) => {
    const ask = await parseBody(req, explainAsk);
    return explainCard(dbOrUnavailable(), getAiProvider(), userId, ask);
  });
}
