import { apiFetch } from "@/lib/api/client";

export type ServerFocus = { day: string; minutes: number };

/** Minutes of focus per day over the last 60 days. */
export const fetchFocus = async () => (await apiFetch<{ entries: ServerFocus[] }>("/api/focus")).entries;
/** Sets the minutes of one day to the total the browser holds (0 removes it). */
export const putFocusRemote = (entry: ServerFocus) => apiFetch<{ ok: true }>("/api/focus", { method: "PUT", body: entry });
