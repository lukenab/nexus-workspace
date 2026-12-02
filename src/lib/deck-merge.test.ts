import { describe, expect, it } from "vitest";
import { mergedSubject, mergedTitle, mergeDecks, mergeKind } from "@/lib/deck-merge";
import type { Deck, LearnItem } from "@/types/learn";

let n = 0;
const ids = () => `new-${++n}`;
const quiz = (q: string, opts: string[], ans: number, extra: Partial<LearnItem> = {}): LearnItem => ({ id: `q-${Math.random()}`, q, a: opts[ans], opts, ans, ease: 1.7, ivl: 9, dueDay: 1, ...extra });
const card = (q: string, a: string, extra: Partial<LearnItem> = {}): LearnItem => ({ id: `c-${Math.random()}`, q, a, ease: 1.7, ivl: 9, dueDay: 1, ...extra });
const deck = (title: string, kind: "quiz" | "cards", items: LearnItem[], subjectId: string | null = null): Deck => ({ id: title, subjectId, title, kind, lastAt: 0, items });

describe("merging multiple choice decks", () => {
  it("keeps every question once, in the order the decks were picked, and starts them fresh", () => {
    const a = deck("Đề 1", "quiz", [quiz("1+1?", ["1", "2", "3"], 1), quiz("2+2?", ["3", "4"], 1)]);
    const b = deck("Đề 2", "quiz", [quiz("3+3?", ["6", "7"], 0)]);
    const out = mergeDecks([a, b], 20000, { makeId: ids });
    expect(out.items.map((i) => i.q)).toEqual(["1+1?", "2+2?", "3+3?"]);
    expect(out.total).toBe(3);
    expect(out.dropped).toEqual([]);
    expect(out.items.every((i) => i.ease === 2.5 && i.ivl === 0 && i.dueDay === 20000)).toBe(true);
    expect(new Set(out.items.map((i) => i.id)).size).toBe(3);
    expect(out.items[0].id).not.toBe(a.items[0].id);
    expect(out.items[0]).toMatchObject({ opts: ["1", "2", "3"], ans: 1, a: "2" });
  });

  it("drops a repeat: the same question, options in any order, the same right one; capitals, accents and spaces do not matter", () => {
    const a = deck("Đề 1", "quiz", [quiz("Đường găng là gì?", ["Đường dài nhất", "Đường ngắn nhất", "Đường dự phòng"], 0)]);
    const b = deck("Đề 2", "quiz", [quiz("  duong  GANG là gì?", ["Duong du phong", "duong dai nhat", "Duong ngan nhat"], 1)]); // the right one is "duong dai nhat"
    const out = mergeDecks([a, b], 1, { makeId: ids });
    expect(out.items).toHaveLength(1);
    expect(out.dropped).toEqual([{ q: "  duong  GANG là gì?", from: "Đề 2", sameAs: "Đề 1", reason: "same" }]);
    expect(out.suspects).toEqual([]);
  });

  it("keeps both and reports a question with the same words but another right answer or other options", () => {
    const a = deck("Đề 1", "quiz", [quiz("Câu X?", ["a", "b", "c"], 0), quiz("Câu Y?", ["a", "b"], 0)]);
    const b = deck("Đề 2", "quiz", [quiz("Câu X?", ["a", "b", "c"], 2), quiz("Câu Y?", ["a", "b", "d"], 0)]);
    const out = mergeDecks([a, b], 1, { makeId: ids });
    expect(out.items).toHaveLength(4);
    expect(out.suspects).toEqual([
      { q: "Câu X?", titles: ["Đề 1", "Đề 2"], dropped: false },
      { q: "Câu Y?", titles: ["Đề 1", "Đề 2"], dropped: false },
    ]);
  });

  it("drops those too when asked, and says so", () => {
    const a = deck("Đề 1", "quiz", [quiz("Câu X?", ["a", "b"], 0)]);
    const b = deck("Đề 2", "quiz", [quiz("Câu X?", ["a", "b"], 1), quiz("Câu Z?", ["a", "b"], 1)]);
    const out = mergeDecks([a, b], 1, { dropSuspects: true, makeId: ids });
    expect(out.items.map((i) => i.q)).toEqual(["Câu X?", "Câu Z?"]);
    expect(out.dropped).toEqual([{ q: "Câu X?", from: "Đề 2", sameAs: "Đề 1", reason: "suspect" }]);
    expect(out.suspects).toEqual([{ q: "Câu X?", titles: ["Đề 1", "Đề 2"], dropped: true }]);
  });

  it("tells a question with two right answers from one with a single right answer", () => {
    const one = quiz("Chọn?", ["a", "b", "c"], 0);
    const two = quiz("Chọn?", ["a", "b", "c"], 0, { multi: [0, 2], a: "a; c" });
    const out = mergeDecks([deck("1", "quiz", [one]), deck("2", "quiz", [two]), deck("3", "quiz", [{ ...two, id: "other" }])], 1, { makeId: ids });
    expect(out.items).toHaveLength(2); // the third is the same as the second
    expect(out.suspects).toHaveLength(1);
    expect(out.items[1].multi).toEqual([0, 2]);
  });

  it("never takes questions with different pictures for the same, but does when the picture is the same", () => {
    const a = deck("Đề 1", "quiz", [quiz("Xem bảng sau?", ["a", "b"], 0, { img: "img-1" })]);
    const b = deck("Đề 2", "quiz", [quiz("Xem bảng sau?", ["a", "b"], 0, { img: "img-2" }), quiz("Xem bảng sau?", ["a", "b"], 0, { img: "img-1" })]);
    const out = mergeDecks([a, b], 1, { makeId: ids });
    expect(out.items.map((i) => i.img)).toEqual(["img-1", "img-2"]);
    expect(out.dropped).toHaveLength(1);
    expect(out.suspects).toEqual([]); // two pictures: nothing to look at
    // one with a picture and one without: the same words, so it is worth a look
    const c = mergeDecks([deck("1", "quiz", [quiz("Xem bảng?", ["a", "b"], 0, { img: "img-1" })]), deck("2", "quiz", [quiz("Xem bảng?", ["a", "b"], 0)])], 1, { makeId: ids });
    expect(c.items).toHaveLength(2);
    expect(c.suspects).toHaveLength(1);
  });

  it("carries an explanation over to the copy that was kept when it had none", () => {
    const a = deck("Đề 1", "quiz", [quiz("Câu X?", ["a", "b"], 0), quiz("Câu Y?", ["a", "b"], 0, { ex: "giữ" })]);
    const b = deck("Đề 2", "quiz", [quiz("Câu X?", ["a", "b"], 0, { ex: "vì thế" }), quiz("Câu Y?", ["a", "b"], 0, { ex: "bỏ" })]);
    const out = mergeDecks([a, b], 1, { makeId: ids });
    expect(out.items.map((i) => i.ex)).toEqual(["vì thế", "giữ"]);
  });

  it("repeats inside one deck are dropped too, and nothing of the sources is changed", () => {
    const a = deck("Đề 1", "quiz", [quiz("Câu X?", ["a", "b"], 0), quiz("Câu X?", ["b", "a"], 1)]);
    const before = JSON.stringify(a);
    const out = mergeDecks([a], 1, { makeId: ids });
    expect(out.items).toHaveLength(1);
    expect(out.dropped[0].sameAs).toBe("Đề 1");
    expect(JSON.stringify(a)).toBe(before);
  });
});

describe("merging flashcard decks", () => {
  it("drops a card with the same term and the same definition, and keeps one with another definition", () => {
    const a = deck("Từ 1", "cards", [card("Dog", "Chó"), card("Cat", "Mèo")]);
    const b = deck("Từ 2", "cards", [card(" dog ", "CHO"), card("Cat", "Con mèo"), card("Bird", "Chim")]);
    const out = mergeDecks([a, b], 5, { makeId: ids });
    expect(out.items.map((i) => [i.q, i.a])).toEqual([["Dog", "Chó"], ["Cat", "Mèo"], ["Cat", "Con mèo"], ["Bird", "Chim"]]);
    expect(out.dropped).toHaveLength(1);
    expect(out.suspects).toEqual([]); // for cards only the exact repeat is looked for
    expect(out.items.every((i) => !i.opts && i.dueDay === 5)).toBe(true);
  });
});

describe("what the dialog starts from", () => {
  it("says whether the decks are of one kind", () => {
    expect(mergeKind([deck("a", "quiz", []), deck("b", "quiz", [])])).toBe("quiz");
    expect(mergeKind([deck("a", "quiz", []), deck("b", "cards", [])])).toBeNull();
    expect(mergeKind([])).toBeNull();
  });
  it("names the new deck from the decks, with 'N đề khác' after three", () => {
    const d = (t: string) => deck(t, "quiz", []);
    expect(mergedTitle([d("A"), d("B")])).toBe("Tổng hợp: A + B");
    expect(mergedTitle([d("A"), d("B"), d("C"), d("D"), d("E")])).toBe("Tổng hợp: A + B + C + 2 đề khác");
    expect(mergedTitle([d("x".repeat(300)), d("B")]).length).toBe(200);
  });
  it("starts with the subject the decks share, otherwise none", () => {
    expect(mergedSubject([deck("a", "quiz", [], "s1"), deck("b", "quiz", [], "s1")])).toBe("s1");
    expect(mergedSubject([deck("a", "quiz", [], "s1"), deck("b", "quiz", [], "s2")])).toBeNull();
    expect(mergedSubject([deck("a", "quiz", [], null), deck("b", "quiz", [], null)])).toBeNull();
  });
});
