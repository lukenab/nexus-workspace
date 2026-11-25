import { gmailRoute, json } from "@/lib/gmail/route";
import { saveItem } from "@/lib/gmail/service";

/** Saves a waiting email as a note in Hộp thư. 404 when it is not one of this person's waiting emails. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return gmailRoute(req, { mutates: true }, async ({ deps }) => {
    const { id } = await ctx.params;
    const note = await saveItem(deps, id);
    return note ? json({ note }) : json({ error: "not_found" }, 404);
  });
}
