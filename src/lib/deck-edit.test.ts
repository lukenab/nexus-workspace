import { describe, expect, it } from "vitest";
import { blankRow, buildItems, rowFromDraft, rowFromItem, rowIsEmpty, type EditRow } from "@/lib/deck-edit";

const TODAY = 20_000;
let n = 0;
const id = () => `new-${++n}`;
const card = (q: string, a: string, over: Partial<EditRow> = {}): EditRow => ({ ...blankRow("cards"), q, a, ...over });
const quiz = (q: string, opts: string[], ans: number, over: Partial<EditRow> = {}): EditRow => ({ ...blankRow("quiz"), q, opts, ans, ...over });

describe("rows of the editor", () => {
  it("starts a quiz row with four empty options and a card row with none, and counts an untouched row as empty", () => {
    expect(blankRow("quiz").opts).toEqual(["", "", "", ""]);
    expect(blankRow("cards").opts).toEqual([]);
    expect(rowIsEmpty(blankRow("quiz"))).toBe(true);
    expect(rowIsEmpty(card(" ", "x"))).toBe(false);
  });
  it("is made from an item with its place in the schedule, or from an imported draft with its source in the note", () => {
    const r = rowFromItem({ id: "i1", q: "Q", a: "A", ease: 2.2, ivl: 4, dueDay: 99 });
    expect(r).toMatchObject({ id: "i1", q: "Q", a: "A", ease: 2.2, ivl: 4, dueDay: 99, opts: [] });
    expect(rowFromDraft("cards", { q: "Q", a: "A", ex: "vì", src: "trang 2" })).toMatchObject({ ex: "vì · Nguồn: trang 2" });
    expect(rowFromDraft("quiz", { q: "Q", a: "b", opts: ["a", "b"], ans: 1 })).toMatchObject({ opts: ["a", "b"], ans: 1 });
  });
});

describe("turning rows into items", () => {
  it("leaves out the empty rows and starts a new item due today with the usual ease, keeping the id and the schedule of an old one", () => {
    const { items, problems } = buildItems("cards", [card("dog", "chó"), blankRow("cards"), card("cat", "mèo", { id: "old", ease: 2.1, ivl: 6, dueDay: 123 })], TODAY, id);
    expect(problems).toEqual([]);
    expect(items).toEqual([
      { id: "new-1", q: "dog", a: "chó", ease: 2.5, ivl: 0, dueDay: TODAY },
      { id: "old", q: "cat", a: "mèo", ease: 2.1, ivl: 6, dueDay: 123 },
    ]);
  });
  it("names what is missing in a card, counting the empty rows too so the number matches the screen", () => {
    const { items, problems } = buildItems("cards", [blankRow("cards"), card("", "chỉ có đáp án"), card("chỉ có hỏi", ""), card("ok", "ok")], TODAY, id);
    expect(items.map((i) => i.q)).toEqual(["ok"]);
    expect(problems).toEqual([
      { row: 2, message: "Thẻ 2 thiếu thuật ngữ." },
      { row: 3, message: "Thẻ 3 thiếu định nghĩa." },
    ]);
  });
  it("keeps the options that are filled in and moves the right answer with them", () => {
    const { items } = buildItems("quiz", [quiz("Q?", ["", "x", "", "y"], 3, { ex: " vì " })], TODAY, id);
    expect(items[0]).toMatchObject({ q: "Q?", opts: ["x", "y"], ans: 1, a: "y", ex: "vì" });
  });
  it("refuses a question with fewer than two options, no right answer (or one that is an empty option), a missing question, and repeated options", () => {
    const { items, problems } = buildItems(
      "quiz",
      [quiz("a?", ["x", "", "", ""], 0), quiz("b?", ["x", "y", "", ""], 2), quiz("", ["x", "y", "", ""], 0), quiz("c?", ["same", "Same", "", ""], 0), quiz("ok?", ["x", "y", "z", ""], 2)],
      TODAY,
      id,
    );
    expect(items).toHaveLength(1);
    expect(problems.map((p) => p.message)).toEqual([
      "Câu 1 cần ít nhất 2 lựa chọn.",
      "Câu 2 chưa có đáp án đúng: hãy chọn một lựa chọn đã điền.",
      "Câu 3 thiếu câu hỏi.",
      "Câu 4 không hợp lệ: quá dài, hoặc có hai lựa chọn giống nhau.",
    ]);
  });
  it("keeps the line breaks of a definition, and refuses text that is too long", () => {
    expect(buildItems("cards", [card("q", "dòng 1\ndòng 2")], TODAY, id).items[0].a).toBe("dòng 1\ndòng 2");
    expect(buildItems("cards", [card("q", "x".repeat(4001))], TODAY, id).problems).toHaveLength(1);
  });
});
