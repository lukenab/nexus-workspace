import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchAllDecks: vi.fn(),
  fetchDocuments: vi.fn(),
  fetchTally: vi.fn(),
  createDeckRemote: vi.fn(),
  patchDeckRemote: vi.fn(),
  deleteDeckRemote: vi.fn(),
  lifecycleDeckRemote: vi.fn(),
  setItemRemote: vi.fn(),
  setItemStatesRemote: vi.fn(),
  addItemRemote: vi.fn(),
  patchItemRemote: vi.fn(),
  deleteItemRemote: vi.fn(),
  putTallyRemote: vi.fn(),
  importDecksRemote: vi.fn(),
  importDocumentsRemote: vi.fn(),
  importTallyRemote: vi.fn(),
  restartResultsRemote: vi.fn(),
}));
vi.mock("@/lib/learn-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import type { ServerDeck, ServerDoc, ServerTally } from "@/lib/learn-api";
import { applyServerLearn, hasUnsyncedLearn, resetLearnSync, setLearnResyncHandler, startLearnSync } from "@/lib/learn-sync-run";
import { dayToDate } from "@/lib/learn-sync";
import { useLearn } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";
import type { Deck } from "@/types/learn";

const TODAY = 20_418;
const deck = (id: string, over: Partial<Deck> = {}): Deck => ({
  id,
  subjectId: null,
  title: id,
  kind: "cards",
  items: [
    { id: `${id}-1`, q: "q1", a: "a1", ease: 2.5, ivl: 0, dueDay: TODAY },
    { id: `${id}-2`, q: "q2", a: "a2", ease: 2.5, ivl: 0, dueDay: TODAY },
  ],
  lastAt: 0,
  ...over,
});
const serverDeck = (id: string, over: Partial<ServerDeck> = {}): ServerDeck => ({
  id,
  subjectId: null,
  title: id,
  kind: "cards",
  lastAt: null,
  archivedAt: null,
  deletedAt: null,
  items: [
    { id: `${id}-1`, q: "q1", a: "a1", ease: 2.5, ivl: 0, dueDate: dayToDate(TODAY) },
    { id: `${id}-2`, q: "q2", a: "a2", ease: 2.5, ivl: 0, dueDate: dayToDate(TODAY) },
  ],
  ...over,
});
const serverDoc = (id: string, over: Partial<ServerDoc> = {}): ServerDoc => ({ id, name: `${id}.pdf`, subjectId: null, ext: "PDF", sizeBytes: 5, hasFile: true, status: "ready", createdAt: "2026-11-20T00:00:00.000Z", ...over });
const store = () => useLearn.getState();
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const backup = vi.fn();
const apply = (over: { owner?: boolean; decks?: ServerDeck[]; docs?: ServerDoc[]; entries?: ServerTally[] } = {}) =>
  applyServerLearn({ userId: "me", owner: over.owner ?? false, decks: over.decks ?? [], docs: over.docs ?? [], entries: over.entries ?? [] });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", { localStorage: { setItem: backup, getItem: () => null } });
  resetLearnSync();
  setLearnResyncHandler(null);
  useLearn.setState({ decks: [], docs: [], log: {}, syncedFor: null, remote: false, seeded: true });
  useUi.setState({ toast: null });
  for (const k of ["createDeckRemote", "patchDeckRemote", "deleteDeckRemote", "lifecycleDeckRemote", "setItemRemote", "addItemRemote", "patchItemRemote", "deleteItemRemote", "putTallyRemote"] as const) api[k].mockResolvedValue({ ok: true });
  startLearnSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function connected(decks: ServerDeck[] = [], entries: ServerTally[] = []) {
  useLearn.setState({ syncedFor: "me" });
  await apply({ decks, entries });
}

describe("the first sync as a person", () => {
  it("sends the owner's decks (with their schedule), documents and review numbers once, and adopts the server's list", async () => {
    useLearn.setState({
      decks: [deck("d1", { items: [{ id: "x", q: "q", a: "a", ease: 2.2, ivl: 6, dueDay: TODAY + 6 }] })],
      docs: [{ id: "f1", name: "Đề cương.pdf", subjectId: null, ext: "PDF", addedAt: Date.parse("2026-11-20T00:00:00.000Z") }],
      log: { [String(TODAY)]: { "": { n: 3, right: 2 } } },
    });
    api.importDecksRemote.mockResolvedValue({ decks: [{ localId: "d1", id: "srv-1" }] });
    api.importDocumentsRemote.mockResolvedValue({ documents: [{ localId: "f1", id: "srv-f" }] });
    api.importTallyRemote.mockResolvedValue({ saved: 1 });
    api.fetchAllDecks.mockResolvedValue([serverDeck("srv-1", { items: [{ id: "srv-i", q: "q", a: "a", ease: 2.2, ivl: 6, dueDate: dayToDate(TODAY + 6) }] })]);
    api.fetchDocuments.mockResolvedValue([serverDoc("srv-f", { name: "Đề cương.pdf", hasFile: false, status: "nofile" })]);
    api.fetchTally.mockResolvedValue([{ day: dayToDate(TODAY), subjectId: null, n: 3, right: 2 }]);

    await apply({ owner: true });

    const sent = api.importDecksRemote.mock.calls[0][0];
    expect(sent[0]).toMatchObject({ localId: "d1", title: "d1", kind: "cards" });
    expect(sent[0].items[0]).toMatchObject({ ease: 2.2, ivl: 6, dueDate: dayToDate(TODAY + 6) });
    expect(sent[0].id).toBeUndefined();
    expect(api.importDocumentsRemote.mock.calls[0][0][0]).toMatchObject({ localId: "f1", name: "Đề cương.pdf", ext: "PDF" });
    expect(api.importTallyRemote.mock.calls[0][0]).toEqual([{ day: dayToDate(TODAY), subjectId: null, n: 3, right: 2 }]);
    expect(store().decks.map((d) => d.id)).toEqual(["srv-1"]);
    expect(store().docs.map((d) => d.id)).toEqual(["srv-f"]);
    expect(store().log[String(TODAY)][""]).toEqual({ n: 3, right: 2 });
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
    expect(hasUnsyncedLearn()).toBe(false);
  });
  it("imports nothing when the server already has decks or documents (another browser did it): the old copy is kept aside, so nothing is made twice", async () => {
    useLearn.setState({ decks: [deck("same"), deck("new-local")], log: { [String(TODAY)]: { "": { n: 1, right: 1 } } } });
    await apply({ owner: true, decks: [serverDeck("srv-1")] });
    expect(api.importDecksRemote).not.toHaveBeenCalled();
    expect(api.importTallyRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-learn-backup-unsynced", expect.stringContaining("new-local"));
    expect(store().decks.map((d) => d.id)).toEqual(["srv-1"]);
    useLearn.setState({ decks: [deck("x")], syncedFor: null, remote: false });
    resetLearnSync();
    await apply({ owner: true, docs: [serverDoc("f1")] });
    expect(api.importDecksRemote).not.toHaveBeenCalled(); // a document alone is enough to say the account is not empty
  });
  it("sends nothing for somebody who is not the owner: their old material is kept aside and they start with the server's", async () => {
    useLearn.setState({ decks: [deck("old-1")], docs: [{ id: "f", name: "x.pdf", subjectId: null, ext: "PDF", addedAt: 1 }], log: { [String(TODAY)]: { "": { n: 1, right: 1 } } } });
    await apply({ decks: [serverDeck("srv-1")] });
    expect(api.importDecksRemote).not.toHaveBeenCalled();
    expect(api.importDocumentsRemote).not.toHaveBeenCalled();
    expect(api.importTallyRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-learn-backup-unsynced", expect.stringContaining("old-1"));
    expect(store().decks.map((d) => d.id)).toEqual(["srv-1"]);
    expect(store().docs).toEqual([]);
    expect(store().log).toEqual({});
  });
  it("never sends what the browser held for somebody else, even for the owner", async () => {
    useLearn.setState({ decks: [deck("theirs")], syncedFor: "someone-else" });
    await apply({ owner: true });
    expect(api.importDecksRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-learn-backup-someone-else", expect.stringContaining("theirs"));
    expect(store().decks).toEqual([]);
  });
  it("makes no backup when there was nothing to keep", async () => {
    await apply({ decks: [serverDeck("srv-1")] });
    expect(backup).not.toHaveBeenCalledWith(expect.stringContaining("nexus-learn-backup"), expect.anything());
  });
});

describe("later refreshes", () => {
  it("replaces the browser's decks and documents with the server's without sending anything back", async () => {
    await connected([serverDeck("a", { title: "Cũ" })]);
    await apply({ decks: [serverDeck("a", { title: "Sửa ở máy khác" }), serverDeck("b")], docs: [serverDoc("f1")] });
    expect(store().decks.map((d) => [d.id, d.title])).toEqual([["a", "Sửa ở máy khác"], ["b", "b"]]);
    expect(store().docs.map((d) => d.id)).toEqual(["f1"]);
    await advance(2000);
    expect(api.patchDeckRemote).not.toHaveBeenCalled();
    expect(api.setItemRemote).not.toHaveBeenCalled();
  });
  it("adds what this browser reviewed to what another browser reviewed, and sends the sum", async () => {
    await connected([serverDeck("a")], [{ day: dayToDate(TODAY), subjectId: null, n: 5, right: 4 }]);
    useLearn.setState((s) => ({ log: { ...s.log, [String(TODAY)]: { "": { n: 7, right: 5 } } } })); // +2 here
    await apply({ decks: [serverDeck("a")], entries: [{ day: dayToDate(TODAY), subjectId: null, n: 9, right: 7 }] }); // +4 elsewhere
    expect(store().log[String(TODAY)][""]).toEqual({ n: 11, right: 8 });
    await advance(100);
    expect(api.putTallyRemote).toHaveBeenCalledWith({ day: dayToDate(TODAY), subjectId: null, n: 11, right: 8 });
  });
});

describe("sending changes", () => {
  it("sends a new deck with the ids it already has, its items, and its schedule", async () => {
    await connected();
    useLearn.getState().addDeck(deck("11111111-1111-4111-8111-111111111111"));
    await advance(700);
    expect(api.createDeckRemote).toHaveBeenCalledTimes(1);
    expect(api.createDeckRemote.mock.calls[0][0]).toMatchObject({ id: "11111111-1111-4111-8111-111111111111", title: "11111111-1111-4111-8111-111111111111", kind: "cards", lastAt: null });
    expect(api.createDeckRemote.mock.calls[0][0].items).toHaveLength(2);
  });
  it("sends a card added to a deck the server has, an edit of a card, and a card taken out", async () => {
    await connected([serverDeck("a")]);
    const added = { id: "a-new", q: "Mới?", a: "Có", ease: 2.5, ivl: 0, dueDay: TODAY };
    useLearn.setState((s) => ({ decks: s.decks.map((d) => (d.id === "a" ? { ...d, items: [...d.items, added] } : d)) }));
    await advance(700);
    expect(api.addItemRemote).toHaveBeenCalledTimes(1);
    expect(api.addItemRemote).toHaveBeenCalledWith("a", { id: "a-new", q: "Mới?", a: "Có", ease: 2.5, ivl: 0, dueDate: dayToDate(TODAY) });
    useLearn.setState((s) => ({ decks: s.decks.map((d) => (d.id === "a" ? { ...d, items: d.items.map((i) => (i.id === "a-1" ? { ...i, q: "Đã sửa?" } : i)).filter((i) => i.id !== "a-2") } : d)) }));
    await advance(700);
    expect(api.patchItemRemote).toHaveBeenCalledWith("a", "a-1", { q: "Đã sửa?" });
    expect(api.deleteItemRemote).toHaveBeenCalledWith("a", "a-2");
    expect(api.addItemRemote).toHaveBeenCalledTimes(1); // nothing is sent twice
    expect(api.createDeckRemote).not.toHaveBeenCalled();
  });
  it("treats a card that is already gone on the server as taken out", async () => {
    await connected([serverDeck("a")]);
    api.deleteItemRemote.mockRejectedValueOnce(new ApiClientError(404, "not_found", "Không tìm thấy."));
    useLearn.setState((s) => ({ decks: s.decks.map((d) => (d.id === "a" ? { ...d, items: d.items.slice(1) } : d)) }));
    await advance(700);
    expect(api.deleteItemRemote).toHaveBeenCalledTimes(1);
    expect(useUi.getState().toast).toBeNull();
  });
  it("sends a pause, and a resume, as a change of the deck", async () => {
    await connected([serverDeck("a")]);
    useLearn.getState().pauseDeck("a", "2026-12-20");
    await advance(700);
    expect(api.patchDeckRemote).toHaveBeenCalledWith("a", { paused: true, pausedUntil: "2026-12-20" });
    useLearn.getState().resumeDeck("a");
    await advance(700);
    expect(api.patchDeckRemote).toHaveBeenLastCalledWith("a", { paused: false, pausedUntil: null });
    expect(useLearn.getState().decks[0].paused).toBeUndefined();
  });
  it("sends a grade as the item's new place in the spaced repetition, the numbers of the day, and 'last studied'", async () => {
    await connected([serverDeck("a")]);
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    expect(api.setItemRemote).toHaveBeenCalledTimes(1);
    expect(api.setItemRemote).toHaveBeenCalledWith("a", "a-1", { ease: 2.5, ivl: 2, dueDate: dayToDate(TODAY + 2), res: 1 });
    expect(api.putTallyRemote).toHaveBeenCalledWith({ day: dayToDate(TODAY), subjectId: null, n: 1, right: 1, fresh: 1 });
    expect(api.patchDeckRemote).toHaveBeenCalledWith("a", { lastAt: expect.any(String) });
    expect(api.setItemRemote.mock.calls.some((c) => c[1] === "a-2")).toBe(false);
  });
  it("sends a new pass (Bắt đầu lại) as one request for the deck, not one for each item, and keeps the schedule", async () => {
    await connected([serverDeck("a", { items: [1, 2, 3].map((n) => ({ id: `a-${n}`, q: `q${n}`, a: `a${n}`, ease: 2.5, ivl: 2, dueDate: dayToDate(TODAY + 2), res: 1 as const })) })]);
    useLearn.getState().restartResults("a");
    await advance(700);
    expect(api.restartResultsRemote).toHaveBeenCalledTimes(1);
    expect(api.restartResultsRemote).toHaveBeenCalledWith("a");
    expect(api.setItemRemote).not.toHaveBeenCalled();
    expect(useLearn.getState().decks[0].items.map((i) => [i.res, i.ivl])).toEqual([[0, 2], [0, 2], [0, 2]]);
    // nothing is sent again, and an answer after it is sent on its own
    await advance(5000);
    expect(api.restartResultsRemote).toHaveBeenCalledTimes(1);
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    expect(api.restartResultsRemote).toHaveBeenCalledTimes(1);
    expect(api.setItemRemote).toHaveBeenCalledTimes(1);
    expect(api.setItemRemote).toHaveBeenCalledWith("a", "a-1", expect.objectContaining({ res: 1 }));
  });
  it("sends many changed items of a deck in one request (a spread of long-overdue items), and the few as one each", async () => {
    const late = Array.from({ length: 12 }, (_, k) => ({ id: `a-${k}`, q: `q${k}`, a: `a${k}`, ease: 2.5, ivl: 3, dueDate: dayToDate(TODAY - 30 - k) }));
    await connected([serverDeck("a", { items: late })]);
    const moved = useLearn.getState().spreadOverdue("a", TODAY);
    expect(moved).toBe(12);
    await advance(700);
    expect(api.setItemStatesRemote).toHaveBeenCalledTimes(1);
    const [deckId, items] = api.setItemStatesRemote.mock.calls[0];
    expect(deckId).toBe("a");
    expect(items).toHaveLength(12);
    expect(items.find((i: { id: string }) => i.id === "a-11")).toMatchObject({ ease: 2.5, ivl: 3, dueDate: dayToDate(TODAY) }); // the longest overdue is due today
    expect(api.setItemRemote).not.toHaveBeenCalled();
    // sent once: nothing new on the next turn
    await advance(5000);
    expect(api.setItemStatesRemote).toHaveBeenCalledTimes(1);
    expect(hasUnsyncedLearn()).toBe(false);
    // a handful go one by one, as before
    useLearn.getState().grade("a", "a-0", 2, true, TODAY);
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    expect(api.setItemStatesRemote).toHaveBeenCalledTimes(1);
    expect(api.setItemRemote).toHaveBeenCalledTimes(2);
  });
  it("sends the numbers of a day once for a burst of answers, and a further answer later as the new total", async () => {
    const third = { id: "a-3", q: "q3", a: "a3", ease: 2.5, ivl: 0, dueDate: dayToDate(TODAY) };
    await connected([serverDeck("a", { items: [...serverDeck("a").items, third] })]);
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    useLearn.getState().grade("a", "a-2", 0, false, TODAY);
    await advance(700);
    expect(api.putTallyRemote).toHaveBeenCalledTimes(1);
    expect(api.putTallyRemote).toHaveBeenLastCalledWith({ day: dayToDate(TODAY), subjectId: null, n: 2, right: 1, fresh: 2 });
    useLearn.getState().grade("a", "a-3", 3, true, TODAY);
    await advance(700);
    expect(api.putTallyRemote).toHaveBeenLastCalledWith({ day: dayToDate(TODAY), subjectId: null, n: 3, right: 2, fresh: 3 });
    // "last studied" moved only the first time (within five minutes it is not worth a request)
    expect(api.patchDeckRemote).toHaveBeenCalledTimes(1);
  });
  it("counts only the first answer of a card in a day, and keeps its place when it is remembered again", async () => {
    await connected([serverDeck("a")]);
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    expect(api.putTallyRemote).toHaveBeenCalledTimes(1);
    expect(api.setItemRemote).toHaveBeenCalledTimes(1);
    expect(useLearn.getState().decks[0].items[0]).toMatchObject({ ivl: 2, dueDay: TODAY + 2 });
    expect(useLearn.getState().log[String(TODAY)][""]).toEqual({ n: 1, right: 1, fresh: 1 });
  });
  it("sends an answer that was taken back: the card as it was, and zero for the numbers of the day", async () => {
    await connected([serverDeck("a")]);
    const undo = useLearn.getState().grade("a", "a-1", 2, true, TODAY)!;
    await advance(700);
    useLearn.getState().ungrade(undo);
    await advance(700);
    expect(api.setItemRemote).toHaveBeenLastCalledWith("a", "a-1", { ease: 2.5, ivl: 0, dueDate: dayToDate(TODAY), res: 0 });
    expect(api.putTallyRemote).toHaveBeenLastCalledWith({ day: dayToDate(TODAY), subjectId: null, n: 0, right: 0 });
    expect(hasUnsyncedLearn()).toBe(false);
  });
  it("sends a reset deck to the server as one change of the pass and one request for the schedules", async () => {
    const studied = (i: number) => ({ id: `a-${i}`, q: `q${i}`, a: "x", ease: 2.6, ivl: 5, dueDate: dayToDate(TODAY + 5), res: 1 as const });
    await connected([serverDeck("a", { items: Array.from({ length: 12 }, (_, i) => studied(i)) })]);
    useLearn.getState().resetDeck("a", TODAY);
    await advance(700);
    expect(api.setItemStatesRemote).toHaveBeenCalledTimes(1);
    const [, sent] = api.setItemStatesRemote.mock.calls[0];
    expect(sent).toHaveLength(12);
    expect(sent[0]).toMatchObject({ ease: 2.5, ivl: 0, dueDate: dayToDate(TODAY), res: 0 });
    expect(api.putTallyRemote).not.toHaveBeenCalled();
    await advance(5000);
    expect(api.setItemStatesRemote).toHaveBeenCalledTimes(1);
    expect(hasUnsyncedLearn()).toBe(false);
  });
  it("puts a deck away and brings it back through the Lưu trữ calls, keeping its items", async () => {
    await connected([serverDeck("a")]);
    useLearn.getState().setLifecycle("a", { archivedAt: "2026-11-26T05:00:00.000Z" });
    await advance(700);
    useLearn.getState().setLifecycle("a", { archivedAt: null });
    await advance(700);
    expect(api.lifecycleDeckRemote.mock.calls.map((c) => c[1])).toEqual(["archive", "restore"]);
    expect(api.setItemRemote).not.toHaveBeenCalled();
    expect(api.patchDeckRemote).not.toHaveBeenCalled();
  });
  it("treats 'already gone' as done when a deck is wiped after its 24 hours", async () => {
    await connected([serverDeck("a", { archivedAt: "2026-11-24T00:00:00.000Z", deletedAt: "2026-11-24T01:00:00.000Z" })]);
    api.deleteDeckRemote.mockRejectedValueOnce(new ApiClientError(404, "not_found", "Không tìm thấy."));
    useLearn.getState().purgeDeleted(Date.parse("2026-11-26T00:00:00.000Z"));
    await advance(700);
    expect(api.deleteDeckRemote).toHaveBeenCalledWith("a");
    expect(useUi.getState().toast).toBeNull();
  });
  it("sends nothing before the server has been reached", async () => {
    useLearn.getState().addDeck(deck("local-only"));
    await advance(2000);
    expect(api.createDeckRemote).not.toHaveBeenCalled();
  });
});

describe("when the server does not take a change", () => {
  it("tells the person why, and asks for the server's version (a refusal)", async () => {
    const resync = vi.fn();
    setLearnResyncHandler(resync);
    await connected([serverDeck("a")]);
    api.setItemRemote.mockRejectedValueOnce(new ApiClientError(422, "validation", "Giá trị không hợp lệ."));
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Giá trị không hợp lệ.");
    expect(resync).toHaveBeenCalledTimes(1);
  });
  it("keeps the answer and tries again later when the server cannot be reached, telling the person only once", async () => {
    await connected([serverDeck("a")]);
    api.setItemRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    useUi.setState({ toast: null });
    useLearn.getState().grade("a", "a-1", 2, true, TODAY);
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được việc học lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedLearn()).toBe(true);
    expect(store().decks[0].items[0].ivl).toBe(2);
    await advance(15_500);
    expect(api.setItemRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedLearn()).toBe(false);
  });
});
