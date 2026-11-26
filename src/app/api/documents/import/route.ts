import { importDocuments } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { importDocumentsBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";

/** Owner only: brings the documents noted down in the owner's browser (they have no file) into their account, once. */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true, owner: true }, async ({ userId }) => {
    const { documents } = await parseBody(req, importDocumentsBody);
    return { documents: await importDocuments(dbOrUnavailable(), userId, documents) };
  });
}
