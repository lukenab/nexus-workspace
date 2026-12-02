import { apiFetch } from "@/lib/api/client";

/** What the share routes answer (app/api/shares). */
export type ShareKind = "deck" | "note";
export type Incoming = { id: string; kind: ShareKind; title: string; senderName: string; itemCount: number; createdAt: string };
export type Outgoing = { id: string; kind: ShareKind; deckKind: "cards" | "quiz" | null; title: string; recipientName: string; itemCount: number; status: "pending" | "accepted" | "declined"; createdAt: string };
export type Recipient = { id: string; email: string; name: string };

/** `limit` is how many of the latest sends to list (30 when left out, at most 100). */
export const fetchShares = (limit?: number) => apiFetch<{ incoming: Incoming[]; outgoing: Outgoing[] }>(limit ? `/api/shares?limit=${limit}` : "/api/shares");
/** Who can be sent to, and (when what is being sent is given) who already got something with that title and when last: `sent` maps a person's id to that time. */
export type Recipients = { people: Recipient[]; sent: Record<string, string> };
export const fetchRecipients = async (what?: { kind: ShareKind; title: string }): Promise<Recipients> => {
  const query = what ? `?kind=${what.kind}&title=${encodeURIComponent(what.title)}` : "";
  const res = await apiFetch<{ people: Recipient[]; sent?: { recipientId: string; sentAt: string }[] }>(`/api/shares/recipients${query}`);
  return { people: res.people, sent: Object.fromEntries((res.sent ?? []).map((s) => [s.recipientId, s.sentAt])) };
};
export const sendShare = async (input: { recipientId: string; kind: ShareKind; sourceId: string }) => (await apiFetch<{ share: Outgoing }>("/api/shares", { method: "POST", body: input })).share;
export const acceptShareRemote = (id: string) => apiFetch<{ kind: ShareKind; id: string }>(`/api/shares/${id}/accept`, { method: "POST" });
export const declineShareRemote = (id: string) => apiFetch<{ ok: true }>(`/api/shares/${id}/decline`, { method: "POST" });
