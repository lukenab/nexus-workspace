import { addItem } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { addItemBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody, parseId } from "@/lib/api/schemas";

/** Adds a card or a question to the end of a deck (201). The browser sends the id it already shows. */
export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { dueDate, ...rest } = await parseBody(req, addItemBody);
    const item = await addItem(dbOrUnavailable(), userId, parseId((await params).id), { ...rest, dueDate });
    if (!item) throw new ApiError("not_found");
    return Response.json({ item }, { status: 201 });
  });
}
