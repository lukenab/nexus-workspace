import { createCategory, listCategories } from "@/db/repos/notes";
import { dbOrUnavailable } from "@/lib/api/db";
import { createCategoryBody } from "@/lib/api/note-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** The person's note categories ("mục"), in order. Hộp thư is not one of them: it is where notes with no category are. */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ categories: await listCategories(dbOrUnavailable(), userId) }));
}

/** Makes a category (201). 422 for an empty or too long name, "Hộp thư", or a name the person already has. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const { id, ...input } = await parseBody(req, createCategoryBody);
    const category = await createCategory(dbOrUnavailable(), userId, input, { id });
    return Response.json({ category }, { status: 201 });
  });
}
