import { apiFetch } from "@/lib/api/client";

/** Sends what the person wrote in "Feedback Nexus" (the sidebar) to the owner of the project. */
export const sendFeedback = (input: { message: string; page: string }) => apiFetch("/api/feedback", { method: "POST", body: input });
