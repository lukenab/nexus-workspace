import { describe, expect, it } from "vitest";
import { convertRange, deleteRange, formatRange, frameRange, isCross, partsOf, replaceRange, sharedFrame, splitAt, styleOfBlocks, textOfRange, type BlockRange } from "@/lib/block-range";
import { listBlock } from "@/lib/note-blocks";
import type { NoteBlock } from "@/types/nexus";

const p = (text: string, extra: Record<string, unknown> = {}): NoteBlock => ({ k: "p", text, ...extra }) as NoteBlock;
const range = (fi: number, fo: number, ti: number, to: number): BlockRange => ({ from: { i: fi, off: fo }, to: { i: ti, off: to } });
const blocks: NoteBlock[] = [p("Một hai ba"), p("Bốn năm sáu"), { k: "h", text: "Tiêu đề" }, p("Bảy tám chín")];

describe("a selection over blocks", () => {
  it("is across blocks only when it starts and ends in different ones", () => {
    expect(isCross(range(0, 2, 1, 3))).toBe(true);
    expect(isCross(range(1, 2, 1, 5))).toBe(false);
  });

  it("deleting joins what was before it and what is after it into one block, with the format of the first, and drops the blocks between", () => {
    const res = deleteRange(blocks, range(0, 4, 3, 4))!;
    expect(res.blocks).toEqual([p("Một tám chín")]);
    expect(res.caret).toEqual({ i: 0, off: 4 });
    // inside one block it is the plain cut
    expect(deleteRange(blocks, range(1, 0, 1, 4))!.blocks[1]).toEqual(p("năm sáu"));
    // a heading at the start keeps being a heading
    expect(deleteRange(blocks, range(2, 3, 3, 4))!.blocks.at(-1)).toEqual({ k: "h", text: "Tiêtám chín" });
  });

  it("keeps the marks of the text on both sides when it joins them", () => {
    const marked: NoteBlock[] = [p("abcdef", { marks: [{ s: 0, e: 3, b: true }] }), p("ghijkl", { marks: [{ s: 3, e: 6, i: true }] })];
    const res = deleteRange(marked, range(0, 2, 1, 3))!;
    expect(res.blocks).toEqual([p("abjkl", { marks: [{ s: 0, e: 2, b: true }, { s: 2, e: 5, i: true }] })]);
  });

  it("typing over it puts the text where it began, with the caret after it", () => {
    const res = replaceRange(blocks, range(0, 4, 1, 5), "X")!;
    expect(res.blocks[0]).toEqual(p("Một Xăm sáu"));
    expect(res.caret).toEqual({ i: 0, off: 5 });
    expect(res.blocks).toHaveLength(3);
  });

  it("Enter after deleting cuts the paragraph where the selection was", () => {
    const deleted = deleteRange(blocks, range(0, 4, 1, 5))!;
    const cut = splitAt(deleted.blocks, deleted.caret.i, deleted.caret.off)!;
    expect(cut.slice(0, 2)).toEqual([p("Một "), p("ăm sáu")]);
    expect(splitAt([{ k: "code", text: "x" }], 0, 0)).toBeNull();
  });

  it("gives the selected part of each text block: the first from its start, the last up to its end, the ones between whole", () => {
    expect(partsOf(blocks, range(0, 4, 3, 4)).map((x) => [x.i, x.s, x.e])).toEqual([[0, 4, 10], [1, 0, 11], [2, 0, 7], [3, 0, 4]]);
    // what is not text is skipped
    expect(partsOf([p("a"), { k: "code", text: "b" }, p("c")], range(0, 0, 2, 1)).map((x) => x.i)).toEqual([0, 2]);
  });

  it("formats the selected text of every block (and the whole of the ones between), takes it off, and aligns every block it touches", () => {
    const bold = formatRange(blocks, range(0, 4, 3, 4), "b", true);
    expect(bold[0]).toEqual(p("Một hai ba", { marks: [{ s: 4, e: 10, b: true }] }));
    expect(bold[1]).toEqual(p("Bốn năm sáu", { b: true })); // every character: back to the whole block
    expect(bold[2]).toEqual({ k: "h", text: "Tiêu đề" }); // a heading is bold already
    expect(bold[3]).toEqual(p("Bảy tám chín", { marks: [{ s: 0, e: 4, b: true }] }));
    expect(formatRange(bold, range(0, 4, 3, 4), "b", undefined)[1]).toEqual(p("Bốn năm sáu"));
    expect(formatRange(blocks, range(0, 4, 1, 2), "a", "center").slice(0, 2)).toEqual([p("Một hai ba", { a: "center" }), p("Bốn năm sáu", { a: "center" })]);
    expect(formatRange(blocks, range(0, 4, 3, 4), "c", "#c2453c")[1]).toEqual(p("Bốn năm sáu", { c: "#c2453c" }));
  });

  it("shows what the toolbar shows: a flag only when every selected character has it", () => {
    const bold = formatRange(blocks, range(0, 4, 3, 4), "b", true);
    expect(styleOfBlocks(bold, range(0, 4, 1, 11)).b).toBe(true);
    expect(styleOfBlocks(bold, range(0, 0, 1, 11)).b).toBe(false); // the start of the first is not bold
    expect(styleOfBlocks(formatRange(blocks, range(0, 0, 1, 11), "c", "#c2453c"), range(0, 0, 1, 11)).c).toBe("#c2453c");
    expect(styleOfBlocks(formatRange(blocks, range(0, 0, 0, 3), "c", "#c2453c"), range(0, 0, 1, 11)).c).toBeUndefined();
  });

  it("copies as one line for each block", () => {
    expect(textOfRange(blocks, range(0, 4, 3, 4))).toBe("hai ba\nBốn năm sáu\nTiêu đề\nBảy ");
    expect(textOfRange([p("a"), listBlock(["x", "y"], "disc"), p("c")], range(0, 0, 2, 1))).toBe("a\nx\ny\nc");
  });
});

describe("turning the selected text into another kind of block", () => {
  const make = (items: string[]) => listBlock(items, "decimal");

  it("a list takes the whole of every paragraph the selection touches, one item for a line, and leaves empty lines out", () => {
    const text: NoteBlock[] = [p("Trước"), p("A. một\nB. hai"), p(""), p("C. ba"), p("Sau")];
    const res = convertRange(text, range(1, 2, 3, 2), "number", make);
    expect(res.blocks).toEqual([p("Trước"), listBlock(["A. một", "B. hai", "C. ba"], "decimal"), p("Sau")]);
    expect(res.at).toBe(1);
  });

  it("code takes exactly the selected text: the start of the first paragraph and the end of the last stay paragraphs", () => {
    const res = convertRange(blocks, range(0, 4, 1, 3), "code", make);
    expect(res.blocks).toEqual([p("Một "), { k: "code", text: "hai ba\nBốn" }, p(" năm sáu"), { k: "h", text: "Tiêu đề" }, p("Bảy tám chín")]);
    expect(res.at).toBe(1);
  });

  it("code from part of one paragraph splits it in three, and from the whole of it leaves nothing around", () => {
    expect(convertRange([p("abc def ghi")], range(0, 4, 0, 7), "code", make).blocks).toEqual([p("abc "), { k: "code", text: "def" }, p(" ghi")]);
    expect(convertRange([p("abc")], range(0, 0, 0, 3), "code", make).blocks).toEqual([{ k: "code", text: "abc" }]);
  });

  it("a block that is not text is left where it is and cuts the run in two", () => {
    const text: NoteBlock[] = [p("a"), { k: "code", text: "x" }, p("b")];
    const res = convertRange(text, range(0, 0, 2, 1), "number", make);
    expect(res.blocks).toEqual([listBlock(["a"], "decimal"), { k: "code", text: "x" }, listBlock(["b"], "decimal")]);
  });

  it("heading, quote and paragraph change each block the selection touches", () => {
    const res = convertRange([p("a"), p("b"), p("c")], range(0, 0, 1, 1), "quote", make);
    expect(res.blocks).toEqual([{ k: "quote", text: "a" }, { k: "quote", text: "b" }, p("c")]);
    expect(convertRange([{ k: "h", text: "a" }, p("b")], range(0, 0, 1, 1), "p", make).blocks).toEqual([p("a"), p("b")]);
  });

  it("makes no list from a selection of nothing but empty lines", () => {
    expect(convertRange([p(""), p("")], range(0, 0, 1, 0), "number", make).blocks).toEqual([p(""), p("")]);
  });
});

describe("frames around text", () => {
  const text: NoteBlock[] = [p("một"), p("hai"), { k: "h", text: "Ba" }, p("bốn")];

  it("puts every block the selection touches in the frame (the whole block, not the selected part), and takes it out", () => {
    const framed = formatRange(text, range(0, 1, 2, 1), "f", "blue");
    expect(framed.map((b) => (b as { f?: string }).f)).toEqual(["blue", "blue", "blue", undefined]);
    expect(framed[0]).toEqual(p("một", { f: "blue" }));
    const bare = formatRange(framed, range(0, 0, 3, 2), "f", undefined);
    expect(bare).toEqual(text);
  });

  it("tells what the toolbar shows: the frame when every block has the same one", () => {
    const framed = formatRange(text, range(0, 0, 2, 1), "f", "green");
    expect(sharedFrame(framed, range(0, 0, 2, 1))).toBe("green");
    expect(sharedFrame(framed, range(0, 0, 3, 1))).toBeUndefined(); // the last one has none
    expect(sharedFrame(framed, range(1, 0, 2, 1))).toBe("green");
  });

  it("a paragraph cut by Enter stays in the frame, whatever kind it was", () => {
    expect(splitAt([p("abcd", { f: "red" })], 0, 2)).toEqual([p("ab", { f: "red" }), p("cd", { f: "red" })]);
    expect(splitAt([{ k: "h", text: "abcd", f: "red" }], 0, 2)).toEqual([{ k: "h", text: "ab", f: "red" }, p("cd", { f: "red" })]);
    expect(splitAt([p("abcd")], 0, 2)).toEqual([p("ab"), p("cd")]);
  });

  it("is kept when a block of text turns into another (heading, quote)", () => {
    const res = convertRange([p("a", { f: "yellow" })], range(0, 0, 0, 1), "quote", (items) => listBlock(items, "disc"));
    expect(res.blocks).toEqual([{ k: "quote", text: "a", f: "yellow" }]);
  });
});

describe("a frame around exactly what is selected", () => {
  const text = "Template:\n\nS1 a\nS1 b\n\nS2 a";
  const frame = (b: NoteBlock) => (b as { f?: string }).f;

  it("cuts a long paragraph (with line breaks) so that only the selected lines are in the frame, and leaves the lines before as they were", () => {
    const start = text.indexOf("S1 a");
    const res = frameRange([p(text)], range(0, start, 0, text.length), "gray");
    expect(res.blocks).toEqual([p("Template:"), p("S1 a\nS1 b\n\nS2 a", { f: "gray" })]);
    expect(res.range).toEqual(range(1, 0, 1, "S1 a\nS1 b\n\nS2 a".length));
  });

  it("cuts it in three when the selection is in the middle, and the parts around it stay plain (and lose the line breaks that separated them)", () => {
    const res = frameRange([p("A\nB\nC\nD")], range(0, 2, 0, 5), "blue");
    expect(res.blocks).toEqual([p("A"), p("B\nC", { f: "blue" }), p("D")]);
    expect(res.range).toEqual(range(1, 0, 1, 3));
  });

  it("a paragraph covered whole just gets the frame, with nothing cut", () => {
    expect(frameRange([p("abc"), p("def")], range(0, 0, 1, 3), "green").blocks).toEqual([p("abc", { f: "green" }), p("def", { f: "green" })]);
  });

  it("over several paragraphs only the first and the last are cut, the ones between are whole", () => {
    const res = frameRange([p("a1\na2"), p("b"), p("c1\nc2")], range(0, 3, 2, 2), "red");
    expect(res.blocks).toEqual([p("a1"), p("a2", { f: "red" }), p("b", { f: "red" }), p("c1", { f: "red" }), p("c2")]);
    expect(res.range).toEqual(range(1, 0, 3, 2));
  });

  it("keeps the marks of the text it cuts", () => {
    const res = frameRange([p("ab\ncd\nef", { marks: [{ s: 3, e: 5, b: true }] })], range(0, 3, 0, 5), "gray");
    expect(res.blocks).toEqual([p("ab"), p("cd", { f: "gray", marks: [{ s: 0, e: 2, b: true }] }), p("ef")]);
  });

  it("takes only the selected part out of a frame, the rest stays in it", () => {
    const res = frameRange([p("A\nB\nC", { f: "blue" })], range(0, 2, 0, 3), undefined);
    expect(res.blocks).toEqual([p("A", { f: "blue" }), p("B"), p("C", { f: "blue" })]);
    expect(frame(res.blocks[1])).toBeUndefined();
    expect(frame(res.blocks[0])).toBe("blue");
  });

  it("changes nothing when only spaces are selected", () => {
    const blocks = [p("ab  cd")];
    expect(frameRange(blocks, range(0, 2, 0, 4), "gray").blocks).toEqual(blocks);
  });

  it("leaves a block that is not text where it is", () => {
    const blocks: NoteBlock[] = [p("a"), { k: "code", text: "x" }, p("b")];
    expect(frameRange(blocks, range(0, 0, 2, 1), "gray").blocks).toEqual([p("a", { f: "gray" }), { k: "code", text: "x" }, p("b", { f: "gray" })]);
  });
});

describe("a list from some lines of a long paragraph", () => {
  const make = (items: string[]) => listBlock(items, "decimal");
  const text = "Trước\nMột\nHai\nBa\nSau";

  it("takes the lines the selection touches, whole, and leaves the lines before and after as paragraphs", () => {
    const from = text.indexOf("ai"); // in the middle of "Hai"
    const to = text.indexOf("a\nSau"); // in the middle of "Ba"
    const res = convertRange([p(text)], range(0, from, 0, to), "number", make);
    expect(res.blocks).toEqual([p("Trước\nMột"), listBlock(["Hai", "Ba"], "decimal"), p("Sau")]);
    expect(res.at).toBe(1);
  });

  it("a selection that starts on the first line and ends on the last turns the paragraph into the list, nothing left around", () => {
    expect(convertRange([p("Một\nHai")], range(0, 1, 0, 6), "number", make).blocks).toEqual([listBlock(["Một", "Hai"], "decimal")]);
  });
});
