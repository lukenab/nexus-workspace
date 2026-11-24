"use client";

import { usePathname } from "next/navigation";
import { pageFromPath } from "@/config/navigation";
import type { PageId } from "@/types/nexus";

export function useCurrentPage(): PageId {
  return pageFromPath(usePathname());
}
