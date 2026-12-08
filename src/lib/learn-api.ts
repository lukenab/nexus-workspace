import { apiFetch } from "@/lib/api/client";
import type { LifecycleAction } from "@/lib/tasks-api";

/** A card or question as /api/decks sends it: the day it is due is a date ('YYYY-MM-DD'). */
export type ServerItem = { id: string; q: string; a: string; opts?: string[]; ans?: number; multi?: number[]; ex?: string; img?: string; ease: number; ivl: number; dueDate: string; res?: 0 | 1 | 2 };
export type ServerDeck = {
  id: string;
  subjectId: string | null;
  title: string;
  kind: "cards" | "quiz";
  items: ServerItem[];
  /** When it was last studied (ISO), null = never. */
  lastAt: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
  /** "Tạm dừng ôn" and its last day; absent when the deck is not paused. */
  paused?: boolean;
  pausedUntil?: string | null;
};
export type ServerDoc = {
  id: string;
  name: string;
  subjectId: string | null;
  ext: string;
  sizeBytes: number;
  hasFile: boolean;
  status: "uploading" | "ready" | "nofile";
  createdAt: string;
};
export type ServerTally = { day: string; subjectId: string | null; n: number; right: number; /** Answers on items never answered before. */ fresh?: number };
export type ItemState = { ease: number; ivl: number; dueDate: string; res?: 0 | 1 | 2 };
export type DeckFields = { subjectId: string | null; title: string; paused: boolean; pausedUntil: string | null };

export const fetchAllDecks = async () => (await apiFetch<{ decks: ServerDeck[] }>("/api/decks?scope=all")).decks;
export const fetchDocuments = async () => (await apiFetch<{ documents: ServerDoc[] }>("/api/documents")).documents;
export const fetchTally = async () => (await apiFetch<{ entries: ServerTally[] }>("/api/learn/log")).entries;

export const createDeckRemote = (deck: Omit<ServerDeck, "archivedAt" | "deletedAt">) => apiFetch<{ deck: ServerDeck }>("/api/decks", { method: "POST", body: deck });
export const patchDeckRemote = (id: string, patch: Partial<DeckFields> & { lastAt?: string | null }) => apiFetch<{ deck: ServerDeck }>(`/api/decks/${id}`, { method: "PATCH", body: patch });
export const deleteDeckRemote = (id: string) => apiFetch<{ ok: true }>(`/api/decks/${id}`, { method: "DELETE" });
export const lifecycleDeckRemote = (id: string, action: LifecycleAction) => apiFetch<{ ok: true }>(`/api/archive/deck/${id}/${action}`, { method: "POST" });
/** What is written on an item (as opposed to where it is in the schedule). `ex: ""` takes the explanation away. */
/** `multi` is the positions of two or more right answers; `[]` takes them away (back to the one in `ans`). */
/** `img` is the id of the question's picture; `""` takes it away. */
export type ItemContent = { q: string; a: string; opts: string[]; ans: number; multi: number[]; ex: string; img: string };
export const addItemRemote = (deckId: string, item: ServerItem) => apiFetch<{ item: ServerItem }>(`/api/decks/${deckId}/items`, { method: "POST", body: item });
export const patchItemRemote = (deckId: string, itemId: string, fields: Partial<ItemContent>) => apiFetch<{ item: ServerItem }>(`/api/decks/${deckId}/items/${itemId}`, { method: "PATCH", body: fields });
export const deleteItemRemote = (deckId: string, itemId: string) => apiFetch<{ ok: true }>(`/api/decks/${deckId}/items/${itemId}`, { method: "DELETE" });
export const setItemRemote = (deckId: string, itemId: string, state: ItemState) => apiFetch<{ ok: true }>(`/api/decks/${deckId}/items/${itemId}`, { method: "PUT", body: state });
/** Where many items of a deck are after a change of many at once (one request, not one for each item). */
export const setItemStatesRemote = (deckId: string, items: (ItemState & { id: string })[]) => apiFetch<{ ok: true }>(`/api/decks/${deckId}/states`, { method: "PUT", body: { items } });
/** "Bắt đầu lại": every item of the deck goes back to "not done yet" in the pass (its schedule is not touched). */
export const restartResultsRemote = (deckId: string) => apiFetch<{ ok: true }>(`/api/decks/${deckId}/restart`, { method: "POST" });
export const putTallyRemote = (entry: ServerTally) => apiFetch<{ ok: true }>("/api/learn/log", { method: "PUT", body: entry });

export const importDecksRemote = (decks: (Omit<ServerDeck, "id" | "archivedAt" | "deletedAt"> & { localId: string; archivedAt: string | null; deletedAt: string | null })[]) =>
  apiFetch<{ decks: { localId: string; id: string }[] }>("/api/decks/import", { method: "POST", body: { decks } });
export const importDocumentsRemote = (documents: { localId: string; name: string; ext: string; subjectId: string | null; addedAt: string }[]) =>
  apiFetch<{ documents: { localId: string; id: string }[] }>("/api/documents/import", { method: "POST", body: { documents } });
export const importTallyRemote = (entries: ServerTally[]) => apiFetch<{ saved: number }>("/api/learn/log/import", { method: "POST", body: { entries } });

/* ---------- documents: the file goes straight to the private bucket ---------- */

export type UploadTicket = { document: ServerDoc; upload: { url: string; method: "PUT"; headers: Record<string, string> } };
export const startDocumentRemote = (body: { id: string; name: string; subjectId: string | null; size: number; type: string }) => apiFetch<UploadTicket>("/api/documents", { method: "POST", body });
export const completeDocumentRemote = (id: string) => apiFetch<{ document: ServerDoc }>(`/api/documents/${id}/complete`, { method: "POST" });
export const deleteDocumentRemote = (id: string) => apiFetch<{ ok: true }>(`/api/documents/${id}`, { method: "DELETE" });
export const documentUrlRemote = async (id: string) => (await apiFetch<{ url: string }>(`/api/documents/${id}/url`)).url;

/* ---------- pictures of questions: the file goes straight to the private bucket ---------- */

export type ImageTicket = { image: { id: string }; upload: { url: string; method: "PUT"; headers: Record<string, string> } };
export const startImageRemote = (body: { id: string; size: number; type: string }) => apiFetch<ImageTicket>("/api/learn-images", { method: "POST", body });
export const completeImageRemote = (id: string) => apiFetch<{ image: { id: string } }>(`/api/learn-images/${id}/complete`, { method: "POST" });
/** Signed addresses to show pictures, by id (at most 100 per call; the server leaves out the ones that are not the person's). */
export const fetchImageUrls = async (ids: string[]) => (await apiFetch<{ urls: Record<string, string> }>(`/api/learn-images/urls?ids=${ids.join(",")}`)).urls;
