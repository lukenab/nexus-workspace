import { apiFetch } from "@/lib/api/client";
import type { DeckDraft } from "@/lib/ai/deck";
import type { AiStatus, JobView, StartInput } from "@/lib/ai/service";

/** The AI routes as the browser calls them. */
export type { AiStatus, DeckDraft, JobView, StartInput };

export const fetchAiStatus = () => apiFetch<AiStatus>("/api/ai/status");
export const giveAiConsentRemote = () => apiFetch<{ ok: true }>("/api/ai/consent", { method: "POST", body: {} });
export const startDeckJobRemote = (input: StartInput) => apiFetch<{ job: JobView }>("/api/ai/decks", { method: "POST", body: input });
export const fetchJob = (id: string, signal?: AbortSignal) => apiFetch<{ job: JobView }>(`/api/ai/jobs/${id}`, { signal });
export const explainRemote = (body: { q: string; a: string; opts?: string[]; picked?: number; ex?: string }) =>
  apiFetch<{ explanation: string; tip?: string }>("/api/ai/explain", { method: "POST", body });
