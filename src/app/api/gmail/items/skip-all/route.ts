import { gmailRoute, json } from "@/lib/gmail/route";
import { skipAllItems } from "@/lib/gmail/service";

/** Skips every waiting email of this person. */
export async function POST(req: Request) {
  return gmailRoute(req, { mutates: true }, async ({ deps }) => json({ count: await skipAllItems(deps) }));
}
