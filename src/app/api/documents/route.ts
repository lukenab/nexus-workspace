import { createDocument, listDocuments } from "@/db/repos/learn";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { createDocumentBody } from "@/lib/api/learn-schemas";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { DOCUMENT_MAX_BYTES, DOCUMENT_TYPES, documentKey, getObjectStore } from "@/lib/object-store";

/** The person's documents (a file still being uploaded is not listed). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => ({ documents: await listDocuments(dbOrUnavailable(), userId) }));
}

/**
 * Starts adding a document: checks the name, the type and the size (at most 20 MB; PDF, PPTX, DOCX or an image), makes the row
 * (status "uploading") and answers with a signed address the browser sends the file to. Then the browser calls `/complete`.
 * 503 while the file storage is not set up.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const body = await parseBody(req, createDocumentBody);
    const kind = DOCUMENT_TYPES[(body.name.split(".").pop() ?? "").toLowerCase()];
    if (!kind) throw new ApiError("validation", "Chỉ nhận PDF, PPTX, DOCX hoặc ảnh (PNG, JPG, WEBP).", { name: "Loại tệp này chưa được hỗ trợ." });
    if (body.size > DOCUMENT_MAX_BYTES) throw new ApiError("validation", "Tệp quá lớn (tối đa 20 MB).", { size: "Tệp quá lớn." });
    const contentType = kind.mime.includes(body.type) ? body.type : kind.mime[0];
    const store = getObjectStore();
    const id = body.id ?? crypto.randomUUID();
    const document = await createDocument(dbOrUnavailable(), userId, { id, name: body.name, ext: kind.ext, sizeBytes: body.size, subjectId: body.subjectId, storageKey: documentKey(userId, id, body.name) });
    const url = await store.presignUpload(documentKey(userId, id, body.name), { contentType, size: body.size });
    return Response.json({ document, upload: { url, method: "PUT", headers: { "Content-Type": contentType } } }, { status: 201 });
  });
}
