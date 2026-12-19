import { apiFetch } from "@/lib/api/client";

/** What the share routes answer (app/api/shares). */
export type ShareKind = "deck" | "note";
export type Incoming = { id: string; kind: ShareKind; title: string; senderId: string; senderName: string; itemCount: number; createdAt: string };
export type Outgoing = { id: string; recipientId: string; /** The deck or note it was made from at the sender (null for a share made before this was kept). */ sourceId: string | null; kind: ShareKind; deckKind: "cards" | "quiz" | null; title: string; recipientName: string; itemCount: number; status: "pending" | "accepted" | "declined" | "revoked"; createdAt: string; respondedAt: string | null };
export type Recipient = { id: string; email: string; name: string };

/** `limit` is how many of the latest sends to list (30 when left out, at most 300). */
export const fetchShares = (limit?: number) => apiFetch<{ incoming: Incoming[]; outgoing: Outgoing[] }>(limit ? `/api/shares?limit=${limit}` : "/api/shares");
/** What became of the last send to somebody: waiting for them, added, or turned down. */
export type SentState = { at: string; status: "pending" | "accepted" | "declined" };
/**
 * Who can be picked to send to, and (when what is being sent is given) who already got it: `sent` maps a person's id to when last and what became of it. `everyone` is true for the owner of the
 * project, whose list is everybody who signed in; for anybody else it is the people they sent to before, and a new person is found by their address (`lookupRecipient`).
 */
export type Recipients = { people: Recipient[]; sent: Record<string, SentState>; everyone: boolean };
export const fetchRecipients = async (what?: { kind: ShareKind; title: string; sourceId?: string }): Promise<Recipients> => {
  const query = what ? `?kind=${what.kind}&title=${encodeURIComponent(what.title)}${what.sourceId ? `&sourceId=${encodeURIComponent(what.sourceId)}` : ""}` : "";
  const res = await apiFetch<{ people: Recipient[]; everyone?: boolean; sent?: { recipientId: string; sentAt: string; status?: SentState["status"] }[] }>(`/api/shares/recipients${query}`);
  return { people: res.people, everyone: res.everyone === true, sent: Object.fromEntries((res.sent ?? []).map((s) => [s.recipientId, { at: s.sentAt, status: s.status ?? "pending" }])) };
};
export const sendShare = async (input: { recipientId: string; kind: ShareKind; sourceId: string }) => (await apiFetch<{ share: Outgoing }>("/api/shares", { method: "POST", body: input })).share;
/** `categoryId`: for a note, the category of the person it goes into (left out or null: Hộp thư); the answer says where it went. */
export const acceptShareRemote = (id: string, categoryId?: string | null) => apiFetch<{ kind: ShareKind; id: string; categoryId?: string | null }>(`/api/shares/${id}/accept`, { method: "POST", ...(categoryId ? { body: { categoryId } } : {}) });
/** Several documents to several people in one request (at most 20 people and 10 documents): how many were sent, and the pairs that were not (404: the person or the document does not exist, 422: an empty deck or too much text, 429: too many waiting for that person). */
export type BatchResult = { sent: number; failed: { recipientId: string; sourceId: string; status: 404 | 422 | 429 }[] };
export const sendSharesBatch = (input: { recipientIds: string[]; kind: ShareKind; sourceIds: string[] }) => apiFetch<BatchResult>("/api/shares/batch", { method: "POST", body: input });
export const declineShareRemote = (id: string) => apiFetch<{ ok: true }>(`/api/shares/${id}/decline`, { method: "POST" });
/** Takes back what was sent and nobody has answered (the owner): one share (404 when it was answered meanwhile), or several at once, answering how many were taken back. */
export const revokeShareRemote = (id: string) => apiFetch<{ ok: true }>(`/api/shares/${id}/revoke`, { method: "POST" });
export const revokeSharesRemote = async (ids: string[]) => (await apiFetch<{ revoked: number }>("/api/shares/revoke", { method: "POST", body: { ids } })).revoked;
/** The person with exactly this address (404 when nobody has it, or they do not receive from this person). */
export const lookupRecipient = async (email: string) => (await apiFetch<{ person: Recipient }>("/api/shares/lookup", { method: "POST", body: { email } })).person;
/** The person blocks whoever sent them this (what that sender still has waiting is turned down); answers who was blocked. */
export const blockSenderRemote = async (shareId: string) => (await apiFetch<{ blocked: { id: string; name: string } }>(`/api/shares/${shareId}/block`, { method: "POST" })).blocked;
/** The people this person blocked, and taking one off the list. */
export type Blocked = { id: string; name: string; at: string };
export const fetchBlocks = async () => (await apiFetch<{ blocks: Blocked[] }>("/api/shares/blocks")).blocks;
export const unblockRemote = (blockedId: string) => apiFetch<{ ok: true }>(`/api/shares/blocks/${blockedId}`, { method: "DELETE" });
