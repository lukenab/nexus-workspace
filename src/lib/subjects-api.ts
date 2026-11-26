import { apiFetch } from "@/lib/api/client";
import type { Subject } from "@/types/subjects";

/** What /api/subjects sends: the subject (and how many tasks use it, which the browser does not need). */
type ServerSubject = Subject & { usage?: unknown };
const toSubject = ({ id, name, color, archivedAt, createdAt }: ServerSubject): Subject => ({ id, name, color, archivedAt, createdAt });

export type FetchedSubjects = { userId: string; subjects: Subject[] };

export async function fetchSubjects(): Promise<FetchedSubjects> {
  const res = await apiFetch<{ userId: string; subjects: ServerSubject[] }>("/api/subjects");
  return { userId: res.userId, subjects: res.subjects.map(toSubject) };
}

export const createSubjectRemote = (s: Pick<Subject, "id" | "name" | "color"> & { archived?: boolean }) =>
  apiFetch<{ subject: Subject }>("/api/subjects", { method: "POST", body: { id: s.id, name: s.name, color: s.color, archived: s.archived } });

export const updateSubjectRemote = (id: string, patch: { name?: string; color?: string; archived?: boolean }) =>
  apiFetch<{ subject: Subject }>(`/api/subjects/${id}`, { method: "PATCH", body: patch });

export const deleteSubjectRemote = (id: string) => apiFetch<{ ok: true }>(`/api/subjects/${id}`, { method: "DELETE" });

/** The id (or null) that the server has for each name given, in the same order. */
export const importSubjectsRemote = (items: { name: string; color?: string; archived?: boolean }[]) =>
  apiFetch<{ subjects: { name: string; id: string | null }[] }>("/api/subjects/import", { method: "POST", body: { items } });
