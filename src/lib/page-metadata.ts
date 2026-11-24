import type { Metadata } from "next";
import { NAV_BY_ID } from "@/config/navigation";
import type { PageId } from "@/types/nexus";

export const pageMetadata = (page: PageId): Metadata => ({ title: NAV_BY_ID[page].label });
