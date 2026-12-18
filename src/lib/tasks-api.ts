import { apiFetch } from "@/lib/api/client";
import type { PlanTask } from "@/types/nexus";

/** A task as /api/tasks sends it; `links` are the ids of its notes. */
export type ServerTask = PlanTask & { updatedAt: string; archivedAt: string | null; deletedAt: string | null };
export type Fields = Pick<PlanTask, "title" | "subjectId" | "status" | "prio" | "statusKey" | "prioKey" | "date" | "time" | "remind" | "estimate" | "note" | "star" | "subs" | "links" | "doneAt">;

export const fetchMe = () => apiFetch<{ userId: string; owner: boolean; access?: { gmail: boolean; spotify: boolean } }>("/api/me");

/** Every task of the person (archived and deleted ones too), following the pages. */
export async function fetchAllTasks(): Promise<ServerTask[]> {
  const all: ServerTask[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 200; i++) {
    const page: { items: ServerTask[]; nextCursor: string | null } = await apiFetch(`/api/tasks?scope=all&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    all.push(...page.items);
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return all;
}

export const createTaskRemote = (id: string, f: Fields) => apiFetch<{ task: ServerTask }>("/api/tasks", { method: "POST", body: { id, ...f } });
export const patchTaskRemote = (id: string, patch: Partial<Fields>, updatedAt?: string) =>
  apiFetch<{ task: ServerTask }>(`/api/tasks/${id}`, { method: "PATCH", body: { ...patch, ...(updatedAt ? { updatedAt } : {}) } });
export const deleteTaskRemote = (id: string) => apiFetch<{ ok: true }>(`/api/tasks/${id}`, { method: "DELETE" });
export type LifecycleAction = "archive" | "restore" | "delete" | "undo";
export const lifecycleRemote = (id: string, action: LifecycleAction, type: "task" | "note" | "habit" = "task") => apiFetch<{ ok: true }>(`/api/archive/${type}/${id}/${action}`, { method: "POST" });
export const importTasksRemote = (tasks: (Fields & { localId: string; archivedAt: string | null; deletedAt: string | null })[]) =>
  apiFetch<{ tasks: { localId: string; id: string }[] }>("/api/tasks/import", { method: "POST", body: { tasks } });
