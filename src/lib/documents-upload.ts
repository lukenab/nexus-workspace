import { ApiClientError } from "@/lib/api/client";
import { completeDocumentRemote, deleteDocumentRemote, documentUrlRemote, startDocumentRemote } from "@/lib/learn-api";
import { docFromServer } from "@/lib/learn-sync";
import type { LearnDoc } from "@/types/learn";

/** What the file picker offers (the server checks again). */
export const DOCUMENT_ACCEPT = ".pdf,.pptx,.docx,.png,.jpg,.jpeg,.webp";

/**
 * Adds a document with its file: the server checks the name, type and size and answers with a short-lived address of the private
 * bucket, the file goes straight there from the browser, and the server is told it arrived (it looks for the file before it counts).
 * Throws an ApiClientError whose message can be shown to the person.
 */
export async function uploadDocument(file: File, subjectId: string | null): Promise<LearnDoc> {
  const id = crypto.randomUUID();
  const ticket = await startDocumentRemote({ id, name: file.name, subjectId, size: file.size, type: file.type });
  let sent: Response;
  try {
    sent = await fetch(ticket.upload.url, { method: ticket.upload.method, headers: ticket.upload.headers, body: file });
  } catch {
    throw new ApiClientError(0, "network", "Không tải được tệp lên. Hãy kiểm tra mạng rồi thử lại.");
  }
  if (!sent.ok) throw new ApiClientError(sent.status, "upload_failed", "Không tải được tệp lên. Hãy thử lại.");
  const { document } = await completeDocumentRemote(id);
  return docFromServer(document);
}

/** Removes a document and its file on the server. A document that is already gone there (404) is what was wanted. */
export async function removeDocument(id: string): Promise<void> {
  try {
    await deleteDocumentRemote(id);
  } catch (error) {
    if (!(error instanceof ApiClientError && error.status === 404)) throw error;
  }
}

/** Opens a document: its signed address is asked for now (it lasts five minutes) and the file is saved under its own name. */
export async function openDocument(id: string): Promise<void> {
  window.location.assign(await documentUrlRemote(id));
}
