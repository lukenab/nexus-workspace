"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { fetchTaskFiles, type TaskFile } from "@/lib/task-files-api";

export const TASK_FILES_KEY = ["task-files"];

/** The files attached to one task. One list for all the person's tasks is fetched once and shared by every open task. */
export function useTaskFiles(taskId: string) {
  const enabled = useDatabaseOn();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: TASK_FILES_KEY, queryFn: fetchTaskFiles, enabled, staleTime: 60_000, retry: false });
  const files: TaskFile[] = (query.data ?? []).filter((f) => f.taskId === taskId && f.status === "ready");
  return { files, loading: enabled && query.isPending, error: query.isError, refresh: () => qc.invalidateQueries({ queryKey: TASK_FILES_KEY }) };
}
