"use client";

import { useQuery } from "@tanstack/react-query";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { fetchMe } from "@/lib/tasks-api";

/** Is the signed-in person the owner of the project? Decides whether the sidebar shows "Quản trị". Always false without a server. */
export function useIsOwner(): boolean {
  const enabled = useDatabaseOn();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, enabled, staleTime: 5 * 60_000, retry: 1 });
  return enabled && me.data?.owner === true;
}
