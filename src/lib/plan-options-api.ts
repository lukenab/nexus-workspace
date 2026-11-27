import { apiFetch } from "@/lib/api/client";
import type { PlanOptionsDoc } from "@/types/plan-options";

/** The statuses and priorities the person added (the built-in ones are not listed). */
export const fetchPlanOptions = async () => (await apiFetch<{ options: PlanOptionsDoc }>("/api/plan-options")).options;
export const savePlanOptionsRemote = (doc: PlanOptionsDoc) => apiFetch<{ options: PlanOptionsDoc }>("/api/plan-options", { method: "PUT", body: doc });
