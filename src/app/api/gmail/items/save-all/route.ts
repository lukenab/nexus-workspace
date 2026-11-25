import { gmailRoute, json } from "@/lib/gmail/route";
import { saveAllItems } from "@/lib/gmail/service";

/** Saves every waiting email of this person as a note in Hộp thư. */
export async function POST(req: Request) {
  return gmailRoute(req, { mutates: true }, async ({ deps }) => json({ count: await saveAllItems(deps) }));
}
