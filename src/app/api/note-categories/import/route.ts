import { importCategories } from "@/db/repos/notes";
import { dbOrUnavailable } from "@/lib/api/db";
import { importCategoriesBody } from "@/lib/api/note-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** Owner only: brings the categories of the owner's browser into their account, once. A name already there returns its id. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { categories } = await parseBody(req, importCategoriesBody);
    return { categories: await importCategories(dbOrUnavailable(), userId, categories) };
  });
}
