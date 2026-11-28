import { ApiClientError, apiFetch } from "@/lib/api/client";
import { settleTasks } from "@/lib/tasks-sync-run";

/** A file attached to a task, as /api/task-files sends it. */
export type TaskFile = { id: string; taskId: string; name: string; ext: string; sizeBytes: number; status: "uploading" | "ready"; createdAt: string };

export const fetchTaskFiles = async () => (await apiFetch<{ files: TaskFile[] }>("/api/task-files")).files;

type Ticket = { file: TaskFile; upload: { url: string; method: string; headers: Record<string, string> } };

/**
 * Attaches a file to a task: the server checks the name, type and size and answers with a short-lived address of the private bucket,
 * the file goes straight there from the browser, and the server is told it arrived (it looks for the file before it counts).
 * A task that was only just made is waited for first, so that the server has it. Throws an ApiClientError whose message can be shown.
 */
export async function uploadTaskFile(file: File, taskId: string): Promise<TaskFile> {
  await settleTasks();
  const id = crypto.randomUUID();
  const ticket = await apiFetch<Ticket>("/api/task-files", { method: "POST", body: { id, taskId, name: file.name, size: file.size, type: file.type } });
  let sent: Response;
  try {
    sent = await fetch(ticket.upload.url, { method: ticket.upload.method, headers: ticket.upload.headers, body: file });
  } catch {
    throw new ApiClientError(0, "network", "Không tải được tệp lên. Hãy kiểm tra mạng rồi thử lại.");
  }
  if (!sent.ok) throw new ApiClientError(sent.status, "upload_failed", "Không tải được tệp lên. Hãy thử lại.");
  return (await apiFetch<{ file: TaskFile }>(`/api/task-files/${id}/complete`, { method: "POST" })).file;
}

/** Removes an attachment and its file. One that is already gone (404) is what was wanted. */
export async function removeTaskFile(id: string): Promise<void> {
  try {
    await apiFetch(`/api/task-files/${id}`, { method: "DELETE" });
  } catch (error) {
    if (!(error instanceof ApiClientError && error.status === 404)) throw error;
  }
}

/** Opens an attachment: its signed address is asked for now (it lasts five minutes) and the file is saved under its own name. */
export async function openTaskFile(id: string): Promise<void> {
  window.location.assign((await apiFetch<{ url: string }>(`/api/task-files/${id}/url`)).url);
}
