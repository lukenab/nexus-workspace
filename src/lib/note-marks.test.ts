import { describe, expect, it } from "vitest";
import { applyStyle, joinBlocks, marksOf, normalizeMarks, runsOf, shownStyles, spliceText, splitMarks, styleOfRange, stylesOf, type TextBlock } from "@/lib/note-marks";

const p = (text: string, rest: Partial<TextBlock> = {}): TextBlock => ({ k: "p", text, ...rest }) as TextBlock;

describe("marks and the style of each character", () => {
  it("a mark covers the characters from s up to e", () => {
    const st = stylesOf(5, [{ s: 1, e: 3, b: true }]);
    expect(st.map((x) => !!x.b)).toEqual([false, true, true, false, false]);
  });
  it("neighbours with the same style are one mark, plain text has none", () => {
    expect(marksOf(stylesOf(6, [{ s: 0, e: 2, b: true }, { s: 2, e: 4, b: true }]))).toEqual([{ s: 0, e: 4, b: true }]);
    expect(marksOf(stylesOf(3, []))).toEqual([]);
  });
  it("a mark outside the text or empty is dropped, and a mark past the end is cut", () => {
    expect(normalizeMarks([{ s: 7, e: 9, b: true }, { s: 2, e: 2, i: true }, { s: 3, e: 99, u: true }], 5)).toEqual([{ s: 3, e: 5, u: true }]);
  });
  it("styles of one range are kept apart: bold and italic on the same word is one mark with both", () => {
    expect(normalizeMarks([{ s: 0, e: 3, b: true }, { s: 1, e: 2, i: true }], 3)).toEqual([
      { s: 0, e: 1, b: true },
      { s: 1, e: 2, b: true, i: true },
      { s: 2, e: 3, b: true },
    ]);
  });
});

describe("making part of a text bold, italic, underlined or colored", () => {
  it("bold on a selection marks only that part", () => {
    const out = applyStyle(p("Project Charter"), 0, 7, "b", true);
    expect(out).toEqual({ k: "p", text: "Project Charter", marks: [{ s: 0, e: 7, b: true }] });
  });
  it("a style that every character ends up with becomes the format of the whole block", () => {
    const half = applyStyle(p("abcd"), 0, 2, "b", true);
    expect(applyStyle(half, 2, 4, "b", true)).toEqual({ k: "p", text: "abcd", b: true });
  });
  it("taking a style off part of a block that was bold as a whole keeps the rest bold", () => {
    const out = applyStyle(p("abcd", { b: true }), 1, 3, "b", undefined);
    expect(out.b).toBeUndefined();
    expect(shownStyles(out).map((x) => !!x.b)).toEqual([true, false, false, true]);
    expect(out.marks).toEqual([{ s: 0, e: 1, b: true }, { s: 3, e: 4, b: true }]);
  });
  it("a color goes on a range and off again", () => {
    const red = applyStyle(p("abcd"), 1, 3, "c", "#c2453c");
    expect(red.marks).toEqual([{ s: 1, e: 3, c: "#c2453c" }]);
    expect(applyStyle(red, 0, 4, "c", undefined)).toEqual(p("abcd"));
  });
  it("nothing selected, or a range outside the text, changes nothing", () => {
    const b = p("abc");
    expect(applyStyle(b, 2, 2, "b", true)).toBe(b);
    expect(applyStyle(b, 5, 9, "b", true)).toBe(b);
  });
  it("keeps the alignment and the other formats of the block", () => {
    const out = applyStyle(p("abcd", { a: "center", i: true }), 0, 2, "b", true);
    expect(out.a).toBe("center");
    expect(out.i).toBe(true);
    expect(out.marks).toEqual([{ s: 0, e: 2, b: true }]);
  });
});

describe("what the toolbar shows", () => {
  const block = applyStyle(p("abcdef"), 0, 3, "b", true);
  it("on only when every selected character has it", () => {
    expect(styleOfRange(block, 0, 3).b).toBe(true);
    expect(styleOfRange(block, 1, 3).b).toBe(true);
    expect(styleOfRange(block, 2, 5).b).toBe(false);
  });
  it("with nothing selected it is the whole block", () => {
    expect(styleOfRange(block, 1, 1).b).toBe(false);
    expect(styleOfRange(p("abc", { b: true }), 1, 1).b).toBe(true);
  });
  it("the color is the one the selection shares, none when they differ", () => {
    const two = applyStyle(applyStyle(p("abcd"), 0, 2, "c", "#c2453c"), 2, 4, "c", "#3a73b8");
    expect(styleOfRange(two, 0, 2).c).toBe("#c2453c");
    expect(styleOfRange(two, 1, 3).c).toBeUndefined();
  });
  it("an empty block shows its own format", () => {
    expect(styleOfRange(p("", { i: true }), 0, 0).i).toBe(true);
  });
});

describe("typing, pasting and line breaks keep the marks in place", () => {
  const bold = applyStyle(p("one two three"), 4, 7, "b", true); // "two"
  it("text typed before a mark moves it", () => {
    expect(spliceText(bold, 0, 0, "ab ").marks).toEqual([{ s: 7, e: 10, b: true }]);
  });
  it("text typed at the end of a marked word goes on in that style", () => {
    expect(spliceText(bold, 7, 7, "s").marks).toEqual([{ s: 4, e: 8, b: true }]);
  });
  it("text typed at the start of a marked word does not take its style", () => {
    expect(spliceText(bold, 4, 4, "x").marks).toEqual([{ s: 5, e: 8, b: true }]);
  });
  it("text inside the marked word takes its style", () => {
    expect(spliceText(bold, 5, 5, "--").marks).toEqual([{ s: 4, e: 9, b: true }]);
  });
  it("deleting the marked text removes the mark, deleting part of it shortens it", () => {
    expect(spliceText(bold, 3, 8, "").marks).toBeUndefined();
    expect(spliceText(bold, 5, 7, "").marks).toEqual([{ s: 4, e: 5, b: true }]);
  });
  it("replacing a selection that starts in a marked word takes the style of the character before it", () => {
    expect(spliceText(bold, 6, 9, "XY").marks).toEqual([{ s: 4, e: 8, b: true }]);
  });
  it("the whole-block format is left alone", () => {
    expect(spliceText(p("abc", { b: true }), 1, 1, "x")).toEqual(p("axbc", { b: true }));
  });
});

describe("cutting and joining blocks", () => {
  const block = applyStyle(applyStyle(p("abcdef"), 1, 3, "b", true), 4, 6, "i", true);
  it("Enter gives each half its own marks, counted from its own start", () => {
    expect(splitMarks(block, 2)).toEqual([[{ s: 1, e: 2, b: true }], [{ s: 0, e: 1, b: true }, { s: 2, e: 4, i: true }]]);
  });
  it("Backspace at the start of the second joins the texts and every character stays as it was shown", () => {
    const joined = joinBlocks(p("ab", { b: true }), applyStyle(p("cd"), 0, 1, "i", true));
    expect(joined.text).toBe("abcd");
    expect(shownStyles(joined).map((x) => [!!x.b, !!x.i])).toEqual([[true, false], [true, false], [false, true], [false, false]]);
  });
  it("two blocks bold as a whole stay one bold block", () => {
    expect(joinBlocks(p("ab", { b: true }), p("cd", { b: true }))).toEqual(p("abcd", { b: true }));
  });
  it("the alignment of the first block stays", () => {
    expect(joinBlocks(p("a", { a: "right" }), p("b", { a: "center" })).a).toBe("right");
  });
});

describe("runs for drawing", () => {
  it("are the stretches of text shown the same way", () => {
    expect(runsOf("abcd", [{ s: 1, e: 3, b: true }])).toEqual([
      { text: "a", style: {} },
      { text: "bc", style: { b: true } },
      { text: "d", style: {} },
    ]);
    expect(runsOf("", undefined)).toEqual([]);
  });
});

describe("highlight", () => {
  it("is a mark on a range and never becomes a format of the whole block", () => {
    const out = applyStyle(p("abcd"), 0, 4, "h", "#f2c94c");
    expect(out.marks).toEqual([{ s: 0, e: 4, h: "#f2c94c" }]);
    expect(out).not.toHaveProperty("h");
  });
  it("goes with the other styles on the same characters and comes off alone", () => {
    const both = applyStyle(applyStyle(p("abcd"), 1, 3, "b", true), 1, 3, "h", "#6fcf97");
    expect(both.marks).toEqual([{ s: 1, e: 3, b: true, h: "#6fcf97" }]);
    expect(applyStyle(both, 1, 3, "h", undefined).marks).toEqual([{ s: 1, e: 3, b: true }]);
  });
  it("shows in the toolbar as the one the selection shares", () => {
    const block = applyStyle(p("abcd"), 0, 2, "h", "#f2c94c");
    expect(styleOfRange(block, 0, 2).h).toBe("#f2c94c");
    expect(styleOfRange(block, 1, 3).h).toBeUndefined();
  });
  it("follows the text like the other marks", () => {
    const block = applyStyle(p("abcd"), 1, 3, "h", "#f2c94c");
    expect(spliceText(block, 0, 0, "xx").marks).toEqual([{ s: 3, e: 5, h: "#f2c94c" }]);
  });
});

describe("font size", () => {
  it("is a mark on a range and never becomes a format of the whole block", () => {
    const out = applyStyle(p("abcd"), 0, 4, "z", 24);
    expect(out.marks).toEqual([{ s: 0, e: 4, z: 24 }]);
    expect(out).not.toHaveProperty("z");
  });
  it("goes with the other styles on the same characters and comes off alone", () => {
    const both = applyStyle(applyStyle(p("abcd"), 1, 3, "b", true), 1, 3, "z", 18);
    expect(both.marks).toEqual([{ s: 1, e: 3, b: true, z: 18 }]);
    expect(applyStyle(both, 1, 3, "z", undefined).marks).toEqual([{ s: 1, e: 3, b: true }]);
  });
  it("two sizes next to each other are two marks, and one size over everything is one", () => {
    const two = applyStyle(applyStyle(p("abcd"), 0, 2, "z", 12), 2, 4, "z", 20);
    expect(two.marks).toEqual([{ s: 0, e: 2, z: 12 }, { s: 2, e: 4, z: 20 }]);
    expect(applyStyle(two, 0, 4, "z", 24).marks).toEqual([{ s: 0, e: 4, z: 24 }]);
  });
  it("shows in the toolbar as the one the selection shares", () => {
    const block = applyStyle(p("abcd"), 0, 2, "z", 24);
    expect(styleOfRange(block, 0, 2).z).toBe(24);
    expect(styleOfRange(block, 1, 3).z).toBeUndefined();
  });
  it("follows the text like the other marks", () => {
    const block = applyStyle(p("abcd"), 1, 3, "z", 24);
    expect(spliceText(block, 0, 0, "xx").marks).toEqual([{ s: 3, e: 5, z: 24 }]);
    expect(spliceText(block, 3, 3, "y").marks).toEqual([{ s: 1, e: 4, z: 24 }]);
  });
});

describe("the size the toolbar shows", () => {
  it("is the common size, nothing when there is none, and mixed when the selection has two", () => {
    const block = applyStyle(applyStyle(p("abcdef"), 0, 2, "z", 24), 2, 4, "z", 12);
    expect(styleOfRange(block, 0, 2)).toMatchObject({ z: 24, zMixed: false });
    expect(styleOfRange(block, 4, 6)).toMatchObject({ z: undefined, zMixed: false });
    expect(styleOfRange(block, 0, 4)).toMatchObject({ z: undefined, zMixed: true });
    expect(styleOfRange(block, 1, 3).zMixed).toBe(true);
  });
});
