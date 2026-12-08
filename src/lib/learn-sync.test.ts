import { describe, expect, it } from "vitest";
import type { ServerDeck, ServerDoc } from "@/lib/learn-api";
import { dateToDay, dayToDate, deckFromServer, deckToServer, diffDecks, diffLog, docFromServer, isEmptyDeckOps, itemFromServer, itemToServer, logFromRows, mergeDecks, mergeLog, tallyRows } from "@/lib/learn-sync";
import { learnDay } from "@/lib/learn";
import type { Deck, LearnItem, ReviewLog } from "@/types/learn";

const DAY = 20_418; // 2025-11-26, a fixed day number
const item = (id: string, over: Partial<LearnItem> = {}): LearnItem => ({ id, q: `q ${id}`, a: `a ${id}`, ease: 2.5, ivl: 0, dueDay: DAY, ...over });
const deck = (id: string, over: Partial<Deck> = {}): Deck => ({ id, subjectId: null, title: id, kind: "cards", items: [item(`${id}-1`), item(`${id}-2`)], lastAt: 0, ...over });
const known = (...decks: Deck[]) => new Map(decks.map((d) => [d.id, d]));

describe("days and dates", () => {
  it("turns a day number into the date the server keeps and back, the way the browser counts days", () => {
    expect(dayToDate(0)).toBe("1970-01-01");
    expect(dayToDate(20_418)).toBe("2025-11-26");
    expect(dateToDay("2025-11-26")).toBe(20_418);
    const local = new Date(2026, 10, 26, 23, 30); // the visitor's own date, whatever the time zone
    expect(dayToDate(learnDay(local))).toBe("2026-11-26");
    for (const d of [0, 1, 20_000, 21_000]) expect(dateToDay(dayToDate(d))).toBe(d);
  });
});

describe("a deck as the server and the browser see it", () => {
  const server: ServerDeck = {
    id: "d1",
    subjectId: "s1",
    title: "Design Pattern",
    kind: "quiz",
    lastAt: "2026-11-25T08:00:00.000Z",
    archivedAt: null,
    deletedAt: null,
    items: [{ id: "i1", q: "Hỏi?", a: "Đúng", opts: ["Sai", "Đúng"], ans: 1, ex: "Vì thế.", ease: 2.2, ivl: 6, dueDate: "2025-11-26" }],
  };
  it("gets the items with their day numbers, and 0 for 'never studied'", () => {
    const d = deckFromServer(server);
    expect(d).toMatchObject({ id: "d1", subjectId: "s1", kind: "quiz", lastAt: Date.parse("2026-11-25T08:00:00.000Z") });
    expect(d.items[0]).toEqual({ id: "i1", q: "Hỏi?", a: "Đúng", opts: ["Sai", "Đúng"], ans: 1, ex: "Vì thế.", ease: 2.2, ivl: 6, dueDay: 20_418 });
    expect(deckFromServer({ ...server, lastAt: null }).lastAt).toBe(0);
  });
  it("goes back to what the server takes, with no key for what a card does not have", () => {
    expect(itemToServer(itemFromServer({ id: "i2", q: "Q", a: "A", ease: 2.5, ivl: 0, dueDate: "2025-11-26" }))).toEqual({ id: "i2", q: "Q", a: "A", ease: 2.5, ivl: 0, dueDate: "2025-11-26" });
    expect(deckToServer(deck("d", { lastAt: 0 })).lastAt).toBeNull();
    expect(deckToServer(deck("d", { lastAt: Date.parse("2026-11-25T08:00:00.000Z") })).lastAt).toBe("2026-11-25T08:00:00.000Z");
  });
  it("carries the result of the pass (res) both ways, and leaves the key out when none was recorded", () => {
    expect(itemFromServer({ id: "i", q: "Q", a: "A", ease: 2.5, ivl: 3, dueDate: "2025-11-26", res: 2 }).res).toBe(2);
    expect("res" in itemFromServer({ id: "i", q: "Q", a: "A", ease: 2.5, ivl: 3, dueDate: "2025-11-26" })).toBe(false);
    expect(itemToServer(item("a", { res: 0 })).res).toBe(0);
    expect("res" in itemToServer(item("a"))).toBe(false);
  });
  it("copies the options, so a request does not change when the screen does", () => {
    const i = item("a", { opts: ["x", "y"], ans: 0 });
    const s = itemToServer(i);
    i.opts![0] = "changed";
    expect(s.opts![0]).toBe("x");
  });
  it("shows a document with its file flag and the time it was added", () => {
    const s: ServerDoc = { id: "f1", name: "Đề cương.pdf", subjectId: null, ext: "PDF", sizeBytes: 10, hasFile: true, status: "ready", createdAt: "2026-11-20T00:00:00.000Z" };
    expect(docFromServer(s)).toEqual({ id: "f1", name: "Đề cương.pdf", subjectId: null, ext: "PDF", addedAt: Date.parse("2026-11-20T00:00:00.000Z"), hasFile: true, size: 10 });
  });
});

describe("what to send to the server", () => {
  it("sends nothing when the browser and the server agree", () => {
    const a = deck("a", { lastAt: 1000 });
    expect(isEmptyDeckOps(diffDecks(known(a), [{ ...a, items: a.items.map((i) => ({ ...i })) }]))).toBe(true);
    expect(isEmptyDeckOps(diffDecks(known(), []))).toBe(true);
  });
  it("creates the decks the server does not know, with their items", () => {
    const ops = diffDecks(known(deck("a")), [deck("a"), deck("b")]);
    expect(ops.create.map((d) => d.id)).toEqual(["b"]);
    expect(ops.items).toEqual([]); // the schedule goes with the create
  });
  it("sends where an item is in the spaced repetition after it was graded, and only that item", () => {
    const before = deck("a");
    const after = { ...before, items: [{ ...before.items[0], ease: 2.65, ivl: 4, dueDay: DAY + 4 }, before.items[1]] };
    expect(diffDecks(known(before), [after]).items).toEqual([{ deckId: "a", itemId: "a-1", state: { ease: 2.65, ivl: 4, dueDate: dayToDate(DAY + 4) } }]);
  });
  it("patches the title and the subject, and 'last studied' only when it moved by more than five minutes", () => {
    const before = deck("a", { lastAt: Date.parse("2026-11-25T08:00:00.000Z"), title: "Cũ" });
    expect(diffDecks(known(before), [{ ...before, lastAt: before.lastAt + 60_000 }]).patch).toEqual([]);
    expect(diffDecks(known(before), [{ ...before, lastAt: before.lastAt + 6 * 60_000 }]).patch).toEqual([{ id: "a", fields: { lastAt: "2026-11-25T08:06:00.000Z" } }]);
    expect(diffDecks(known(before), [{ ...before, title: "Mới", subjectId: "s1" }]).patch).toEqual([{ id: "a", fields: { title: "Mới", subjectId: "s1" } }]);
  });
  it("sends the first time a never studied deck is studied", () => {
    const before = deck("a", { lastAt: 0 });
    expect(diffDecks(known(before), [{ ...before, lastAt: Date.parse("2026-11-26T08:00:00.000Z") }]).patch[0].fields.lastAt).toBe("2026-11-26T08:00:00.000Z");
  });
  it("removes the decks that are gone, and puts a deck away through the Lưu trữ calls", () => {
    expect(diffDecks(known(deck("a"), deck("b")), [deck("a")]).remove).toEqual(["b"]);
    const ops = diffDecks(known(deck("a")), [deck("a", { archivedAt: "2026-11-25T01:00:00Z" })]);
    expect(ops.lifecycle).toEqual([{ id: "a", steps: ["archive"] }]);
    expect(ops.patch).toEqual([]);
  });
  it("sends an item the server never had, with its place in the schedule, to the deck that exists", () => {
    const before = deck("a");
    const added = item("extra", { q: "Mới?", a: "Có", ease: 2.1, ivl: 3 });
    const ops = diffDecks(known(before), [{ ...before, items: [...before.items, added] }]);
    expect(ops.itemsAdd).toEqual([{ deckId: "a", item: added }]);
    expect(ops.itemsPatch).toEqual([]);
    expect(ops.items).toEqual([]);
  });
  it("sends only the fields of an item that were edited, and an explanation taken away as an empty one", () => {
    const before = deck("a", { items: [item("a-1", { ex: "cũ" }), item("a-2")] });
    const ops = diffDecks(known(before), [{ ...before, items: [item("a-1", { q: "Sửa?" }), item("a-2", { a: "khác", ex: "mới" })] }]);
    expect(ops.itemsPatch).toEqual([
      { deckId: "a", itemId: "a-1", fields: { q: "Sửa?", ex: "" } },
      { deckId: "a", itemId: "a-2", fields: { a: "khác", ex: "mới" } },
    ]);
    expect(ops.items).toEqual([]);
  });
  it("sends the options and the right answer of a question that was edited", () => {
    const before = deck("a", { kind: "quiz", items: [item("a-1", { opts: ["x", "y"], ans: 0 })] });
    const ops = diffDecks(known(before), [{ ...before, items: [item("a-1", { opts: ["x", "y", "z"], ans: 2 })] }]);
    expect(ops.itemsPatch).toEqual([{ deckId: "a", itemId: "a-1", fields: { opts: ["x", "y", "z"], ans: 2 } }]);
  });
  it("sends the removal of an item taken out of a deck, and does not mix it with a new deck", () => {
    const before = deck("a");
    expect(diffDecks(known(before), [{ ...before, items: [before.items[0]] }]).itemsRemove).toEqual([{ deckId: "a", itemId: "a-2" }]);
    expect(diffDecks(known(), [before]).itemsRemove).toEqual([]);
  });
});

describe("Tạm dừng ôn travels with the deck", () => {
  const paused = (over: Partial<Deck> = {}) => deck("a", { paused: true, pausedUntil: "2026-12-20", ...over });
  it("is read from the server and goes back, and the keys are left out for a deck that is not paused", () => {
    const server: ServerDeck = { id: "a", subjectId: null, title: "a", kind: "cards", lastAt: null, archivedAt: null, deletedAt: null, items: [], paused: true, pausedUntil: "2026-12-20" };
    expect(deckFromServer(server)).toMatchObject({ paused: true, pausedUntil: "2026-12-20" });
    expect("paused" in deckFromServer({ ...server, paused: false, pausedUntil: null })).toBe(false);
    expect(deckToServer(paused())).toMatchObject({ paused: true, pausedUntil: "2026-12-20" });
    expect("paused" in deckToServer(deck("a"))).toBe(false);
  });
  it("sends a pause, a change of its day, and a resume, each as a change of the deck", () => {
    expect(diffDecks(known(deck("a")), [paused()]).patch).toEqual([{ id: "a", fields: { paused: true, pausedUntil: "2026-12-20" } }]);
    expect(diffDecks(known(paused()), [paused({ pausedUntil: "2026-12-25" })]).patch).toEqual([{ id: "a", fields: { pausedUntil: "2026-12-25" } }]);
    expect(diffDecks(known(paused()), [deck("a")]).patch).toEqual([{ id: "a", fields: { paused: false, pausedUntil: null } }]);
    expect(isEmptyDeckOps(diffDecks(known(paused()), [paused()]))).toBe(true);
  });
  it("is kept by the merge when the person paused here, and taken from the server where the person did nothing", () => {
    expect(mergeDecks(known(deck("a")), [paused()], [deck("a")])[0]).toMatchObject({ paused: true, pausedUntil: "2026-12-20" });
    expect(mergeDecks(known(deck("a")), [deck("a")], [paused()])[0]).toMatchObject({ paused: true });
  });
});

describe("a new pass through a deck (Bắt đầu lại)", () => {
  const withRes = (d: Deck, res: (0 | 1 | 2 | undefined)[]): Deck => ({ ...d, items: d.items.map((i, k) => (res[k] === undefined ? i : { ...i, res: res[k] })) });
  const three = (res: (0 | 1 | 2 | undefined)[]) => withRes(deck("a", { items: [item("a-1", { ivl: 2 }), item("a-2", { ivl: 5 }), item("a-3")] }), res);
  it("is one request for the deck, and the items are not sent one by one", () => {
    const before = three([1, 2, 1]);
    const after = three([0, 0, 0]);
    const ops = diffDecks(known(before), [after]);
    expect(ops.restart).toEqual(["a"]);
    expect(ops.items).toEqual([]);
    expect(isEmptyDeckOps(ops)).toBe(false);
  });
  it("counts items that only had no recorded result before (read from the schedule) as going back too", () => {
    expect(diffDecks(known(three([undefined, undefined, undefined])), [three([0, 0, 0])]).restart).toEqual(["a"]);
  });
  it("is not a restart when fewer than two items went back (it goes as the one item's state), and not when nothing changed", () => {
    const one = diffDecks(known(three([1, 0, 0])), [three([0, 0, 0])]);
    expect(one.restart).toEqual([]);
    expect(one.items).toEqual([{ deckId: "a", itemId: "a-1", state: { ease: 2.5, ivl: 2, dueDate: dayToDate(DAY), res: 0 } }]);
    expect(isEmptyDeckOps(diffDecks(known(three([0, 0, 0])), [three([0, 0, 0])]))).toBe(true);
  });
  it("sends an answer given after the restart on its own, with its result", () => {
    const before = three([1, 2, 1]);
    const after = three([0, 0, 0]);
    after.items[1] = { ...after.items[1], ivl: 6, dueDay: DAY + 6, res: 1 };
    const ops = diffDecks(known(before), [after]);
    expect(ops.restart).toEqual(["a"]);
    expect(ops.items).toEqual([{ deckId: "a", itemId: "a-2", state: { ease: 2.5, ivl: 6, dueDate: dayToDate(DAY + 6), res: 1 } }]);
  });
  it("sends the result with a grade", () => {
    const before = deck("a");
    const after = { ...before, items: [{ ...before.items[0], ivl: 2, dueDay: DAY + 2, res: 1 as const }, before.items[1]] };
    expect(diffDecks(known(before), [after]).items[0].state).toEqual({ ease: 2.5, ivl: 2, dueDate: dayToDate(DAY + 2), res: 1 });
  });
  it("is kept by the merge when the person restarted here, and the server's result stays where the person did nothing", () => {
    const base = three([1, 2, 1]);
    const merged = mergeDecks(known(base), [three([0, 0, 0])], [three([1, 2, 1])])[0];
    expect(merged.items.map((i) => i.res)).toEqual([0, 0, 0]);
    const elsewhere = mergeDecks(known(base), [three([1, 2, 1])], [three([0, 0, 0])])[0];
    expect(elsewhere.items.map((i) => i.res)).toEqual([0, 0, 0]);
  });
});

describe("the review numbers", () => {
  const log: ReviewLog = { [String(DAY)]: { "": { n: 3, right: 2 }, s1: { n: 5, right: 5 } }, [String(DAY - 1)]: { s1: { n: 1, right: 0 } } };
  it("goes to rows and back, with 'no subject' as null", () => {
    const rows = tallyRows(log);
    expect(rows).toEqual(expect.arrayContaining([{ day: "2025-11-26", subjectId: null, n: 3, right: 2 }, { day: "2025-11-26", subjectId: "s1", n: 5, right: 5 }, { day: "2025-11-25", subjectId: "s1", n: 1, right: 0 }]));
    expect(logFromRows(rows)).toEqual(log);
  });
  it("finds the days that changed, and ignores days the browser dropped for being old", () => {
    const next: ReviewLog = { [String(DAY)]: { "": { n: 4, right: 3 }, s1: { n: 5, right: 5 } } };
    expect(diffLog(log, next)).toEqual([{ day: "2025-11-26", subjectId: null, n: 4, right: 3 }]);
    expect(diffLog(log, log)).toEqual([]);
    expect(diffLog({}, next)).toHaveLength(2);
  });
  it("adds up what two browsers reviewed: the server's number plus what this browser added since", () => {
    const base: ReviewLog = { [String(DAY)]: { s1: { n: 5, right: 4 } } };
    const local: ReviewLog = { [String(DAY)]: { s1: { n: 8, right: 6 } } }; // +3, +2 here
    const server: ReviewLog = { [String(DAY)]: { s1: { n: 9, right: 8 } } }; // +4, +4 elsewhere
    expect(mergeLog(base, local, server)[String(DAY)].s1).toEqual({ n: 12, right: 10 });
  });
  it("keeps the server's numbers where nothing changed here, adds a day made here, and never counts more right than reviewed", () => {
    const base: ReviewLog = { [String(DAY)]: { s1: { n: 5, right: 4 } } };
    const merged = mergeLog(base, { [String(DAY)]: { s1: { n: 5, right: 4 } }, [String(DAY + 1)]: { "": { n: 2, right: 1 } } }, { [String(DAY)]: { s1: { n: 7, right: 6 } } });
    expect(merged[String(DAY)].s1).toEqual({ n: 7, right: 6 });
    expect(merged[String(DAY + 1)][""]).toEqual({ n: 2, right: 1 });
    const clamped = mergeLog({ [String(DAY)]: { s1: { n: 5, right: 0 } } }, { [String(DAY)]: { s1: { n: 5, right: 5 } } }, { [String(DAY)]: { s1: { n: 5, right: 3 } } });
    expect(clamped[String(DAY)].s1.right).toBeLessThanOrEqual(clamped[String(DAY)].s1.n);
  });
  it("carries how many answers were on new items (fresh) to rows and back, and sees a change of it", () => {
    const withFresh: ReviewLog = { [String(DAY)]: { "": { n: 6, right: 4, fresh: 3 } } };
    expect(tallyRows(withFresh)).toEqual([{ day: "2025-11-26", subjectId: null, n: 6, right: 4, fresh: 3 }]);
    expect(logFromRows(tallyRows(withFresh))).toEqual(withFresh);
    expect(logFromRows([{ day: "2025-11-26", subjectId: null, n: 6, right: 4, fresh: 0 }])).toEqual({ [String(DAY)]: { "": { n: 6, right: 4 } } });
    expect(diffLog({ [String(DAY)]: { "": { n: 6, right: 4 } } }, withFresh)).toHaveLength(1);
    expect(diffLog(withFresh, withFresh)).toEqual([]);
  });
  it("adds up fresh like the other counters, and never counts more new than reviewed", () => {
    const base: ReviewLog = { [String(DAY)]: { s1: { n: 5, right: 4, fresh: 1 } } };
    const local: ReviewLog = { [String(DAY)]: { s1: { n: 8, right: 6, fresh: 3 } } }; // +3, +2, +2 here
    const server: ReviewLog = { [String(DAY)]: { s1: { n: 9, right: 8, fresh: 2 } } }; // +4, +4, +1 elsewhere
    expect(mergeLog(base, local, server)[String(DAY)].s1).toEqual({ n: 12, right: 10, fresh: 4 });
    const clamped = mergeLog({ [String(DAY)]: { s1: { n: 2, right: 2 } } }, { [String(DAY)]: { s1: { n: 2, right: 2, fresh: 2 } } }, { [String(DAY)]: { s1: { n: 2, right: 2, fresh: 2 } } });
    expect(clamped[String(DAY)].s1.fresh).toBeLessThanOrEqual(2);
  });
  it("trusts the server when nothing is known about the browser's earlier state, but keeps a day only this browser has", () => {
    const merged = mergeLog({}, { [String(DAY)]: { s1: { n: 99, right: 99 } }, [String(DAY + 1)]: { s1: { n: 2, right: 1 } } }, { [String(DAY)]: { s1: { n: 5, right: 4 } } });
    expect(merged[String(DAY)].s1).toEqual({ n: 5, right: 4 });
    expect(merged[String(DAY + 1)].s1).toEqual({ n: 2, right: 1 });
  });
});

describe("meeting the server again after a while", () => {
  const merge = (base: Deck[], local: Deck[], server: Deck[]) => mergeDecks(known(...base), local, server);
  const graded = (d: Deck, index: number, over: Partial<LearnItem>): Deck => ({ ...d, items: d.items.map((i, k) => (k === index ? { ...i, ...over } : i)) });

  it("takes the server's version of a deck the person did not touch", () => {
    const out = merge([deck("a")], [deck("a")], [deck("a", { title: "Sửa ở máy khác", lastAt: 5 })]);
    expect(out[0]).toMatchObject({ title: "Sửa ở máy khác", lastAt: 5 });
  });
  it("keeps the items the person graded here, next to the items graded elsewhere", () => {
    const base = deck("a");
    const local = graded(base, 0, { ease: 2.65, ivl: 4, dueDay: DAY + 4 });
    const server = graded(base, 1, { ease: 2.35, ivl: 1, dueDay: DAY + 1 });
    const out = merge([base], [local], [server])[0];
    expect(out.items[0]).toMatchObject({ ease: 2.65, ivl: 4, dueDay: DAY + 4 });
    expect(out.items[1]).toMatchObject({ ease: 2.35, ivl: 1, dueDay: DAY + 1 });
  });
  it("lets the person win an item both graded, with its three numbers together", () => {
    const base = deck("a");
    const out = merge([base], [graded(base, 0, { ease: 2.65, ivl: 4, dueDay: DAY + 4 })], [graded(base, 0, { ease: 2.3, ivl: 1, dueDay: DAY + 1 })])[0];
    expect(out.items[0]).toMatchObject({ ease: 2.65, ivl: 4, dueDay: DAY + 4 });
  });
  it("keeps the later 'last studied', and the title or subject the person changed", () => {
    const base = deck("a", { title: "Cũ", lastAt: 100 });
    const out = merge([base], [{ ...base, title: "Của tôi", lastAt: 300 }], [{ ...base, subjectId: "s1", lastAt: 200 }])[0];
    expect(out).toMatchObject({ title: "Của tôi", subjectId: "s1", lastAt: 300 });
  });
  it("keeps a deck made offline, adds one made elsewhere, drops one removed elsewhere, and keeps removed what the person removed", () => {
    const out = merge([deck("a"), deck("b"), deck("c")], [deck("a"), deck("c"), deck("offline")], [deck("a"), deck("b"), deck("elsewhere")]);
    expect(out.map((d) => d.id).sort()).toEqual(["a", "elsewhere", "offline"]);
  });
  it("keeps what the person did in Lưu trữ", () => {
    expect(merge([deck("a")], [deck("a", { archivedAt: "2026-11-25T01:00:00Z" })], [deck("a")])[0].archivedAt).toBe("2026-11-25T01:00:00Z");
    expect(merge([deck("a")], [deck("a")], [deck("a", { archivedAt: "2026-11-25T02:00:00Z" })])[0].archivedAt).toBe("2026-11-25T02:00:00Z");
  });
  it("trusts the server when nothing is known about the browser's earlier state", () => {
    const out = merge([], [deck("a", { title: "Cũ" }), deck("only-here")], [deck("a", { title: "Của server" }), deck("b")]);
    expect(out.find((d) => d.id === "a")?.title).toBe("Của server");
    expect(out.map((d) => d.id).sort()).toEqual(["a", "b", "only-here"]);
  });
  it("sends nothing afterwards when the person changed nothing", () => {
    const serverDecks = [deck("a", { title: "Mới ở server", lastAt: 99_000_000 }), deck("b")];
    const out = merge([deck("a"), deck("b")], [deck("a"), deck("b")], serverDecks);
    expect(isEmptyDeckOps(diffDecks(known(...serverDecks), out))).toBe(true);
  });
});

describe("meeting the server again after items were edited", () => {
  const merge = (base: Deck[], local: Deck[], server: Deck[]) => mergeDecks(known(...base), local, server);
  const two = () => deck("a", { items: [item("a-1"), item("a-2")] });

  it("keeps what the browser wrote on an item and takes the server's for the other fields and the other items", () => {
    const base = two();
    const local = { ...base, items: [item("a-1", { q: "Sửa ở đây?" }), item("a-2")] };
    const server = { ...base, items: [item("a-1", { a: "sửa ở nơi khác" }), item("a-2", { q: "server sửa" })] };
    const [out] = merge([base], [local], [server]);
    expect(out.items[0]).toMatchObject({ q: "Sửa ở đây?", a: "sửa ở nơi khác" });
    expect(out.items[1].q).toBe("server sửa");
  });
  it("keeps an item made here since the base, and takes one made elsewhere", () => {
    const base = two();
    const made = item("a-new", { q: "Tạo ở đây?" });
    const elsewhere = item("a-else", { q: "Tạo ở nơi khác?" });
    const [out] = merge([base], [{ ...base, items: [...base.items, made] }], [{ ...base, items: [...base.items, elsewhere] }]);
    expect(out.items.map((i) => i.id)).toEqual(["a-1", "a-2", "a-else", "a-new"]);
  });
  it("keeps an item taken out here out, and lets one taken out elsewhere go", () => {
    const base = two();
    const [out] = merge([base], [{ ...base, items: [base.items[0]] }], [base]);
    expect(out.items.map((i) => i.id)).toEqual(["a-1"]);
    const [out2] = merge([base], [base], [{ ...base, items: [base.items[0]] }]);
    expect(out2.items.map((i) => i.id)).toEqual(["a-1"]);
  });
  it("keeps the schedule of an item that was reviewed here while its words were edited elsewhere", () => {
    const base = two();
    const local = { ...base, items: [item("a-1", { ease: 2.2, ivl: 5, dueDay: DAY + 5 }), item("a-2")] };
    const server = { ...base, items: [item("a-1", { q: "đổi ở server" }), item("a-2")] };
    expect(merge([base], [local], [server])[0].items[0]).toMatchObject({ q: "đổi ở server", ease: 2.2, ivl: 5, dueDay: DAY + 5 });
  });
  it("drops an explanation the browser took away, and the options a card never had", () => {
    const base = deck("a", { items: [item("a-1", { ex: "cũ" })] });
    const [out] = merge([base], [{ ...base, items: [item("a-1")] }], [base]);
    expect(out.items[0].ex).toBeUndefined();
    expect("opts" in out.items[0]).toBe(false);
  });
});
