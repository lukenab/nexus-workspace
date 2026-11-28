import { gmailRoute, json } from "@/lib/gmail/route";
import { disconnectGmail } from "@/lib/gmail/service";

/** Revokes the token at Google and removes the connection and the waiting emails. Notes already saved stay. */
export async function POST(req: Request) {
  return gmailRoute(req, { mutates: true, open: true }, async ({ deps }) => json(await disconnectGmail(deps)));
}
