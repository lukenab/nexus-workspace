import { gmailRoute, json } from "@/lib/gmail/route";
import { skipItem } from "@/lib/gmail/service";

/** Skips a waiting email (it does not come back). 404 when it is not one of this person's waiting emails. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return gmailRoute(req, { mutates: true }, async ({ deps }) => {
    const { id } = await ctx.params;
    return (await skipItem(deps, id)) ? json({ ok: true }) : json({ error: "not_found" }, 404);
  });
}
