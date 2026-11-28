"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { fetchTaskFiles, type FileOwner, type TaskFile } from "@/lib/task-files-api";

export const TASK_FILES_KEY = ["task-files"];

/** The files attached to one task or note. One list for all the person's files is fetched once and shared by everything that is open. */
export function useTaskFiles(owner: FileOwner) {
  const enabled = useDatabaseOn();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: TASK_FILES_KEY, queryFn: fetchTaskFiles, enabled, staleTime: 60_000, retry: false });
  const files: TaskFile[] = (query.data ?? []).filter((f) => ("taskId" in owner ? f.taskId === owner.taskId : f.noteId === owner.noteId) && f.status === "ready");
  return { files, loading: enabled && query.isPending, error: query.isError, refresh: () => qc.invalidateQueries({ queryKey: TASK_FILES_KEY }) };
}
