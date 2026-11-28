import { z } from "zod";
import { createTaskFile, listTaskFiles } from "@/db/repos/task-files";
import { dbOrUnavailable } from "@/lib/api/db";
import { ApiError } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/route";
import { parseBody } from "@/lib/api/schemas";
import { DOCUMENT_MAX_BYTES, TASK_FILE_TYPES, documentKey, getObjectStore } from "@/lib/object-store";

const createBody = z
  .object({
    id: z.uuid().optional(),
    /** Exactly one of the two: the task or the note the file is for. */
    taskId: z.uuid().optional(),
    noteId: z.uuid().optional(),
    name: z.string().trim().min(1).max(200),
    /** The size in bytes of the file about to be sent, and its type as the browser reports it. */
    size: z.number().int().min(1),
    type: z.string().max(120).default(""),
  })
  .refine((b) => (b.taskId === undefined) !== (b.noteId === undefined), { message: "Dùng taskId hoặc noteId, không dùng cả hai." });

/** The files attached to the person's tasks and notes that are ready (of one task with `?taskId=`, of one note with `?noteId=`). */
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const params = new URL(req.url).searchParams;
    return { files: await listTaskFiles(dbOrUnavailable(), userId, { taskId: params.get("taskId") ?? undefined, noteId: params.get("noteId") ?? undefined }) };
  });
}

/**
 * Starts attaching a file to a task or a note: checks the name, the type and the size (at most 20 MB; PDF, Word, PowerPoint, Excel, text or an
 * image), makes the row (status "uploading") and answers with a signed address the browser sends the file to. Then the browser calls
 * `/complete`. 404 for a task or note that is not the person's, 422 past 10 files a task, 503 while the file storage is not set up.
 */
export function POST(req: Request) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const body = await parseBody(req, createBody);
    const kind = TASK_FILE_TYPES[(body.name.split(".").pop() ?? "").toLowerCase()];
    if (!kind) throw new ApiError("validation", "Chỉ nhận PDF, Word, PowerPoint, Excel, văn bản (TXT) hoặc ảnh (PNG, JPG, WEBP).", { name: "Loại tệp này chưa được hỗ trợ." });
    if (body.size > DOCUMENT_MAX_BYTES) throw new ApiError("validation", "Tệp quá lớn (tối đa 20 MB).", { size: "Tệp quá lớn." });
    const contentType = kind.mime.includes(body.type) ? body.type : kind.mime[0];
    const store = getObjectStore();
    const id = body.id ?? crypto.randomUUID();
    const key = documentKey(userId, id, body.name);
    const file = await createTaskFile(dbOrUnavailable(), userId, { id, taskId: body.taskId, noteId: body.noteId, name: body.name, ext: kind.ext, sizeBytes: body.size, storageKey: key });
    const url = await store.presignUpload(key, { contentType, size: body.size });
    return Response.json({ file, upload: { url, method: "PUT", headers: { "Content-Type": contentType } } }, { status: 201 });
  });
}
