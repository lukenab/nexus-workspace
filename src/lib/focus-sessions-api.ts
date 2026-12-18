import { apiFetch } from "@/lib/api/client";
import type { FocusSession } from "@/types/nexus";

/** The stretches of focus of the last 120 days. */
export const fetchFocusSessions = async () => (await apiFetch<{ sessions: FocusSession[] }>("/api/focus-sessions")).sessions;
/** Adds stretches of focus (up to 50); one the server already holds is left alone. */
export const postFocusSessions = (sessions: FocusSession[]) => apiFetch<{ added: number }>("/api/focus-sessions", { method: "POST", body: { sessions } });
export const deleteFocusSessionRemote = (id: string) => apiFetch<{ ok: true }>(`/api/focus-sessions/${id}`, { method: "DELETE" });
