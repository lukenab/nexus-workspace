import { describe, expect, it } from "vitest";
import { QUIZ_PROMPT } from "@/config/learn";
import { buildItems, blankRow, rowFromDraft, rowFromItem } from "@/lib/deck-edit";
import { fromJson, parseImport } from "@/lib/deck-import";
import { fitSize, pickedImage } from "@/lib/item-image";
import { diffDecks, itemFromServer, itemToServer, mergeDecks } from "@/lib/learn-sync";
import type { Deck, LearnItem } from "@/types/learn";

const IMG = "11111111-1111-4111-8111-111111111111";
const IMG2 = "22222222-2222-4222-8222-222222222222";
const item = (extra: Partial<LearnItem> = {}): LearnItem => ({ id: "i1", q: "Thời gian của đường găng?", a: "14", opts: ["11", "14", "9", "13"], ans: 1, ease: 2.5, ivl: 0, dueDay: 20000, ...extra });
const deck = (items: LearnItem[]): Deck => ({ id: "d1", subjectId: null, title: "Bộ", kind: "quiz", items, lastAt: 0 });

describe("shrinking a picture", () => {
  it("cuts the longest side to 1600 pixels, keeps the shape, and never makes a small picture bigger", () => {
    expect(fitSize(3200, 1600)).toEqual({ width: 1600, height: 800 });
    expect(fitSize(1000, 4000)).toEqual({ width: 400, height: 1600 });
    expect(fitSize(300, 200)).toEqual({ width: 300, height: 200 });
    expect(fitSize(0, 0)).toEqual({ width: 1, height: 1 });
  });
  it("takes the first picture from what was pasted or dropped, and nothing when it is only text", () => {
    const png = new File(["x"], "a.png", { type: "image/png" });
    const txt = new File(["x"], "a.txt", { type: "text/plain" });
    expect(pickedImage({ files: [txt, png] as unknown as FileList })).toBe(png);
    expect(pickedImage({ files: [txt] as unknown as FileList })).toBeNull();
    expect(pickedImage({})).toBeNull();
  });
});

describe("a question's picture in the browser's items", () => {
  it("goes to the server and back as `img`, and a question without one has none", () => {
    expect(itemToServer(item({ img: IMG })).img).toBe(IMG);
    expect("img" in itemToServer(item())).toBe(false);
    expect(itemFromServer({ ...itemToServer(item({ img: IMG })) }).img).toBe(IMG);
    expect("img" in itemFromServer(itemToServer(item()))).toBe(false);
  });
  it("is sent as a change when it is put on, replaced, or taken away (taken away is the empty text)", () => {
    const known = new Map([["d1", deck([item()])]]);
    expect(diffDecks(known, [deck([item({ img: IMG })])]).itemsPatch).toEqual([{ deckId: "d1", itemId: "i1", fields: { img: IMG } }]);
    const withOne = new Map([["d1", deck([item({ img: IMG })])]]);
    expect(diffDecks(withOne, [deck([item({ img: IMG2 })])]).itemsPatch[0].fields).toEqual({ img: IMG2 });
    expect(diffDecks(withOne, [deck([item()])]).itemsPatch[0].fields).toEqual({ img: "" });
    expect(diffDecks(withOne, [deck([item({ img: IMG })])]).itemsPatch).toEqual([]);
  });
  it("is kept when the browser meets the server again: the browser's change wins where it changed, the server's elsewhere", () => {
    const base = new Map([["d1", deck([item()])]]);
    // this browser put a picture on; the server has the same question unchanged
    expect(mergeDecks(base, [deck([item({ img: IMG })])], [deck([item()])])[0].items[0].img).toBe(IMG);
    // somebody else put a picture on and this browser did not touch it
    expect(mergeDecks(base, [deck([item()])], [deck([item({ img: IMG2 })])])[0].items[0].img).toBe(IMG2);
    // this browser took one away
    const had = new Map([["d1", deck([item({ img: IMG })])]]);
    expect(mergeDecks(had, [deck([item()])], [deck([item({ img: IMG })])])[0].items[0].img).toBeUndefined();
  });
});

describe("the deck editor and a question's picture", () => {
  it("a row keeps its picture into the item, for a question only", () => {
    const row = { ...rowFromItem(item({ img: IMG })), }; // from an item that has one
    expect(row.img).toBe(IMG);
    expect(buildItems("quiz", [row], 20000).items[0].img).toBe(IMG);
    const cardRow = { ...blankRow("cards"), q: "dog", a: "chó", img: IMG };
    expect(buildItems("cards", [cardRow], 20000).items[0].img).toBeUndefined();
    expect(buildItems("quiz", [{ ...row, img: undefined }], 20000).items[0].img).toBeUndefined();
  });
});

describe("the import and a question that needs a picture", () => {
  const json = (extra: object) => JSON.stringify({ kind: "quiz", items: [{ q: "Bảng sau cho biết thời gian. Đường găng dài bao lâu?", opts: ["11", "14", "9", "13"], ans: 1, ...extra }, { q: "Chỉ có chữ", opts: ["a", "b"], ans: 0 }] });
  it('"img": true marks the question, and the others are not marked', () => {
    const r = fromJson(json({ img: true }));
    expect(r.problems).toEqual([]);
    expect(r.items.map((i) => i.needsImage)).toEqual([true, undefined]);
  });
  it("anything but true is ignored (a link is not a picture the app can keep)", () => {
    expect(fromJson(json({ img: "https://example.com/a.png" })).items[0].needsImage).toBeUndefined();
    expect(fromJson(json({ img: false })).items[0].needsImage).toBeUndefined();
  });
  it("goes through the whole import, and into the editor's row as a reminder", () => {
    const r = parseImport(json({ img: true }));
    expect(r.items[0].needsImage).toBe(true);
    expect(rowFromDraft("quiz", r.items[0]).needsImage).toBe(true);
    expect(rowFromDraft("quiz", r.items[1]).needsImage).toBeUndefined();
  });
  it('the prompt for the chatbot asks for "img": true on a question with a table or a figure', () => {
    expect(QUIZ_PROMPT).toContain('"img":true');
    expect(QUIZ_PROMPT).toContain("bảng");
  });
});
