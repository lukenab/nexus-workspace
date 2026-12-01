import { apiFetch } from "@/lib/api/client";

/** What the share routes answer (app/api/shares). */
export type ShareKind = "deck" | "note";
export type Incoming = { id: string; kind: ShareKind; title: string; senderName: string; itemCount: number; createdAt: string };
export type Outgoing = { id: string; kind: ShareKind; title: string; recipientName: string; itemCount: number; status: "pending" | "accepted" | "declined"; createdAt: string };
export type Recipient = { id: string; email: string; name: string };

export const fetchShares = () => apiFetch<{ incoming: Incoming[]; outgoing: Outgoing[] }>("/api/shares");
export const fetchRecipients = async () => (await apiFetch<{ people: Recipient[] }>("/api/shares/recipients")).people;
export const sendShare = async (input: { recipientId: string; kind: ShareKind; sourceId: string }) => (await apiFetch<{ share: Outgoing }>("/api/shares", { method: "POST", body: input })).share;
export const acceptShareRemote = (id: string) => apiFetch<{ kind: ShareKind; id: string }>(`/api/shares/${id}/accept`, { method: "POST" });
export const declineShareRemote = (id: string) => apiFetch<{ ok: true }>(`/api/shares/${id}/decline`, { method: "POST" });
