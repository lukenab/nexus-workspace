import { gmailRoute, json } from "@/lib/gmail/route";
import { getGmailState } from "@/lib/gmail/service";

/** The person's Gmail connection and the emails waiting. Never contains a token. */
export async function GET(req: Request) {
  return gmailRoute(req, { mutates: false }, async ({ deps }) => json(await getGmailState(deps.db, deps.userId)));
}
