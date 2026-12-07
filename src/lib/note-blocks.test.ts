import { describe, expect, it } from "vitest";
import { CELL_SIZE, HEADING_SIZE, TEXT_SIZE, defaultSizeOf, sizesFor, emptyTable, marksFit, cellMarks, marksAddCol, marksAddRow, marksRemoveCol, marksRemoveRow, marksSetCell, COL_MAX, COL_MIN, COL_NEW, TABLE_COLS_MAX, clampWidth, widthsAddCol, widthsRemoveCol, widthsSet, TABLE_ROWS_MAX, blockFromText, convertBlock, emptyBlock, insertBlock, isEmptyBlock, isFormattable, kindOf, listBlock, markerOf, unmarkItem, withListStyle, removeBlock, replaceBlock, tableAddCol, tableAddRow, tableRemoveCol, tableRemoveRow, tableSetCell, toggledFormat, toggledKind, withFormat } from "@/lib/note-blocks";
import type { NoteBlock } from "@/types/nexus";

const p = (text: string): NoteBlock => ({ k: "p", text });

describe("what is typed in Viết tiếp becomes a block", () => {
  it("nothing for blanks, a paragraph for plain text (line breaks kept)", () => {
    expect(blockFromText("   \n ")).toBeNull();
    expect(blockFromText("Một dòng.  ")).toEqual(p("Một dòng."));
    expect(blockFromText("Dòng một\nDòng hai")).toEqual(p("Dòng một\nDòng hai"));
  });
  it("# is a heading and > a quote, when it is a single line", () => {
    expect(blockFromText("# Mục tiêu")).toEqual({ k: "h", text: "Mục tiêu" });
    expect(blockFromText("## Nhỏ hơn")).toEqual({ k: "h", text: "Nhỏ hơn" });
    expect(blockFromText("> Trích dẫn")).toEqual({ k: "quote", text: "Trích dẫn" });
    expect(blockFromText("#không có dấu cách")).toEqual(p("#không có dấu cách"));
  });
  it("[] lines make a checklist, [x] is done, and a mixed text stays a paragraph", () => {
    expect(blockFromText("[] Một\n- [ ] Hai\n[x] Ba")).toEqual({ k: "check", items: [{ t: "Một", done: false }, { t: "Hai", done: false }, { t: "Ba", done: true }] });
    expect(blockFromText("[] Một\nvà một câu thường")).toEqual(p("[] Một\nvà một câu thường"));
  });
  it("a fenced text is a code block without the fences", () => {
    expect(blockFromText("```\nconst a = 1;\n```")).toEqual({ k: "code", text: "const a = 1;" });
    expect(blockFromText("```ts\nlet x;\nlet y;\n```")).toEqual({ k: "code", text: "let x;\nlet y;" });
  });
});

describe("blocks", () => {
  it("a new block is empty, and a checklist starts with one empty item", () => {
    expect(emptyBlock("p")).toEqual(p(""));
    expect(isEmptyBlock(emptyBlock("check"))).toBe(true);
    expect(isEmptyBlock({ k: "check", items: [{ t: "x", done: false }] })).toBe(false);
    expect(isEmptyBlock(p("  "))).toBe(true);
  });
  it("replace, remove and insert return new lists and leave the old one alone", () => {
    const list = [p("a"), p("b"), p("c")];
    expect(replaceBlock(list, 1, p("B")).map((b) => (b as { text: string }).text)).toEqual(["a", "B", "c"]);
    expect(removeBlock(list, 0).length).toBe(2);
    expect(insertBlock(list, 1, p("x")).map((b) => (b as { text: string }).text)).toEqual(["a", "x", "b", "c"]);
    expect(list.length).toBe(3);
  });
});

describe("formatting a block of text", () => {
  it("only a paragraph, a heading or a quote can be formatted", () => {
    expect([p("x"), { k: "h", text: "x" }, { k: "quote", text: "x" }].every((b) => isFormattable(b as NoteBlock))).toBe(true);
    expect([{ k: "code", text: "x" }, emptyBlock("check"), emptyBlock("table")].some((b) => isFormattable(b as NoteBlock))).toBe(false);
    expect(isFormattable(undefined)).toBe(false);
  });
  it("turns bold, italic and underline on and off, and a block that is plain again is stored plain", () => {
    const bold = toggledFormat(p("a"), "b");
    expect(bold).toEqual({ k: "p", text: "a", b: true });
    expect(toggledFormat(bold, "b")).toEqual(p("a"));
    expect(toggledFormat(toggledFormat(p("a"), "i"), "u")).toEqual({ k: "p", text: "a", i: true, u: true });
  });
  it("sets a color and an alignment, and taking them off (or aligning left) leaves nothing behind", () => {
    const styled = withFormat(withFormat(p("a"), "c", "#c2453c"), "a", "center");
    expect(styled).toEqual({ k: "p", text: "a", c: "#c2453c", a: "center" });
    expect(withFormat(styled, "a", "left")).toEqual({ k: "p", text: "a", c: "#c2453c" });
    expect(withFormat(withFormat(styled, "a", undefined), "c", undefined)).toEqual(p("a"));
    expect(withFormat({ k: "code", text: "x" }, "b", true)).toEqual({ k: "code", text: "x" });
  });
});

describe("a table", () => {
  const grid = (rows: number, cols: number) => Array.from({ length: rows }, () => Array.from({ length: cols }, () => ""));
  it("starts as three by three and is empty until a cell has text", () => {
    const table = emptyBlock("table");
    expect(table).toEqual({ k: "table", rows: grid(3, 3) });
    expect(isEmptyBlock(table)).toBe(true);
    expect(isEmptyBlock({ k: "table", rows: tableSetCell(grid(2, 2), 1, 0, "x") })).toBe(false);
  });
  it("adds a row or a column after a place, and keeps within the limits", () => {
    expect(tableAddRow(grid(2, 3))).toHaveLength(3);
    expect(tableAddRow(tableSetCell(grid(2, 2), 0, 0, "a"), 0).map((r) => r[0])).toEqual(["a", "", ""]);
    expect(tableAddCol(grid(2, 2))[0]).toHaveLength(3);
    expect(tableAddCol(grid(1, TABLE_COLS_MAX))[0]).toHaveLength(TABLE_COLS_MAX);
    expect(tableAddRow(grid(TABLE_ROWS_MAX, 2))).toHaveLength(TABLE_ROWS_MAX);
  });
  it("removes a row or a column, but never the last one", () => {
    expect(tableRemoveRow(grid(3, 2), 1)).toHaveLength(2);
    expect(tableRemoveRow(grid(1, 2), 0)).toHaveLength(1);
    expect(tableRemoveCol(grid(2, 3), 0)[0]).toHaveLength(2);
    expect(tableRemoveCol(grid(2, 1), 0)[0]).toHaveLength(1);
  });
  it("changes one cell and leaves the old table alone", () => {
    const before = grid(2, 2);
    const after = tableSetCell(before, 1, 1, "ô");
    expect(after[1][1]).toBe("ô");
    expect(before[1][1]).toBe("");
  });
});

describe("turning a block into another kind", () => {
  it("a paragraph becomes a heading or a quote and keeps its text and its format", () => {
    const styled: NoteBlock = { k: "p", text: "a", i: true, c: "#c2453c" };
    expect(convertBlock(styled, "h")).toEqual({ k: "h", text: "a", i: true, c: "#c2453c" });
    expect(convertBlock(styled, "quote")).toEqual({ k: "quote", text: "a", i: true, c: "#c2453c" });
  });
  it("code keeps only the text, and going back to a paragraph does not bring a format from nowhere", () => {
    const code = convertBlock({ k: "p", text: "x = 1", b: true }, "code");
    expect(code).toEqual({ k: "code", text: "x = 1" });
    expect(convertBlock(code, "p")).toEqual(p("x = 1"));
  });
  it("a checklist has one item for each line, at least one, and turns back into lines", () => {
    expect(convertBlock(p("a\n\n b "), "check")).toEqual({ k: "check", items: [{ t: "a", done: false }, { t: "b", done: false }] });
    expect(convertBlock(p(""), "check")).toEqual(emptyBlock("check"));
    expect(convertBlock({ k: "check", items: [{ t: "a", done: true }, { t: "b", done: false }] }, "p")).toEqual(p("a\nb"));
  });
  it("a table and the same kind are left alone", () => {
    const table = emptyBlock("table");
    expect(convertBlock(table, "p")).toBe(table);
    expect(convertBlock(p("a"), "table").k).toBe("p");
    const h: NoteBlock = { k: "h", text: "x" };
    expect(convertBlock(h, "h")).toBe(h);
  });
  it("the same button twice goes back to a paragraph", () => {
    const h = toggledKind(p("a"), "h");
    expect(h).toEqual({ k: "h", text: "a" });
    expect(toggledKind(h, "h")).toEqual(p("a"));
    expect(toggledKind(h, "quote")).toEqual({ k: "quote", text: "a" });
  });
});

describe("formatting that goes with a block", () => {
  it("turning a block into another kind keeps the marks of its text", () => {
    const marked: NoteBlock = { k: "p", text: "abc", marks: [{ s: 0, e: 1, b: true }] };
    expect(convertBlock(marked, "h")).toEqual({ k: "h", text: "abc", marks: [{ s: 0, e: 1, b: true }] });
    expect(convertBlock(marked, "code")).toEqual({ k: "code", text: "abc" });
  });
});

describe("the widths of the columns of a table", () => {
  it("stay within the least and the most a column can have", () => {
    expect(clampWidth(3)).toBe(COL_MIN);
    expect(clampWidth(99999)).toBe(COL_MAX);
    expect(clampWidth(120.6)).toBe(121);
  });
  it("a column added after another gets the usual width, and a removed one takes its width away", () => {
    expect(widthsAddCol([100, 200], 0)).toEqual([100, COL_NEW, 200]);
    expect(widthsAddCol([100, 200], 1)).toEqual([100, 200, COL_NEW]);
    expect(widthsRemoveCol([100, COL_NEW, 200], 1)).toEqual([100, 200]);
  });
  it("without widths there is nothing to keep in step", () => {
    expect(widthsAddCol(undefined, 0)).toBeUndefined();
    expect(widthsRemoveCol(undefined, 0)).toBeUndefined();
  });
  it("one column is set and the others stay", () => {
    expect(widthsSet([100, 200, 300], 1, 250)).toEqual([100, 250, 300]);
    expect(widthsSet([100, 200], 0, 1)).toEqual([COL_MIN, 200]);
  });
});

describe("the formatting of the text in the cells of a table", () => {
  const rows = [["a", "b"], ["c", "d"]];
  const bold = [{ s: 0, e: 1, b: true as const }];
  it("a table with nothing formatted has none, and setting a cell makes a grid of the table's size", () => {
    expect(marksSetCell(undefined, rows, 0, 1, [])).toBeUndefined();
    expect(marksSetCell(undefined, rows, 1, 0, bold)).toEqual([[[], []], [bold, []]]);
    expect(cellMarks(marksSetCell(undefined, rows, 1, 0, bold), 1, 0)).toEqual(bold);
    expect(cellMarks(undefined, 5, 5)).toEqual([]);
  });
  it("the last formatted cell cleared leaves no marks at all", () => {
    const set = marksSetCell(undefined, rows, 0, 0, bold);
    expect(marksSetCell(set, rows, 0, 0, [])).toBeUndefined();
  });
  it("a row or a column added or removed moves the marks with their cells", () => {
    const set = marksSetCell(undefined, rows, 1, 1, bold);
    expect(marksAddRow(set, 0)).toEqual([[[], []], [[], []], [[], bold]]);
    expect(marksAddCol(set, 0)).toEqual([[[], [], []], [[], [], bold]]);
    expect(marksRemoveRow(set, 0)).toEqual([[[], bold]]);
    expect(marksRemoveCol(set, 0)).toEqual([[[]], [bold]]);
    expect(marksRemoveCol(set, 1)).toBeUndefined();
    expect(marksAddRow(undefined, 0)).toBeUndefined();
  });
});

describe("a table of a chosen size", () => {
  it("is as many rows and columns as asked, within the limits of a table", () => {
    expect(emptyTable(2, 3)).toEqual({ k: "table", rows: [["", "", ""], ["", "", ""]] });
    const big = emptyTable(999, 999);
    expect(big.k === "table" && big.rows.length).toBe(TABLE_ROWS_MAX);
    expect(big.k === "table" && big.rows[0].length).toBe(TABLE_COLS_MAX);
    expect(emptyTable(0, 0)).toEqual({ k: "table", rows: [[""]] });
  });
  it("the grid of marks is made the size of the rows when cells were added", () => {
    const bold = [{ s: 0, e: 1, b: true as const }];
    const grid = marksSetCell(undefined, [["a"]], 0, 0, bold);
    expect(marksFit(grid, [["a", ""], ["", ""]])).toEqual([[bold, []], [[], []]]);
    expect(marksFit(undefined, [["a"]])).toBeUndefined();
  });
});

describe("the sizes of the font size menu", () => {
  it("each kind of block has its own default size", () => {
    expect(defaultSizeOf({ k: "p", text: "" })).toBe(TEXT_SIZE);
    expect(defaultSizeOf({ k: "h", text: "" })).toBe(HEADING_SIZE);
    expect(defaultSizeOf({ k: "table", rows: [[""]] })).toBe(CELL_SIZE);
    expect(defaultSizeOf(undefined)).toBe(TEXT_SIZE);
  });
  it("the menu lists the usual sizes in order with the default of the block in it", () => {
    expect(sizesFor({ k: "p", text: "" })).toEqual([12, 14, 16, 18, 20, 24, 32]);
    expect(sizesFor({ k: "h", text: "" })).toEqual([12, 14, 16, 18, 20, 21, 24, 32]);
    expect(sizesFor({ k: "table", rows: [[""]] })).toEqual([12, 14, 16, 18, 20, 24, 32]);
  });
});

describe("lists with bullets and with numbers", () => {
  const bullets = (...texts: string[]): NoteBlock => listBlock(texts, "disc");
  const numbers = (style: "decimal" | "paren" | "lower" | "upper" | "lroman" | "uroman", start: number, ...texts: string[]): NoteBlock => listBlock(texts, style, start);

  it("are kinds of their own for the person, though they are stored as a checklist with `list`", () => {
    expect(kindOf(bullets("a"))).toBe("bullet");
    expect(kindOf(listBlock(["a"], "square"))).toBe("bullet");
    expect(kindOf(listBlock(["a"], "lroman"))).toBe("number");
    expect(kindOf({ k: "check", items: [{ t: "a", done: false }] })).toBe("check");
    expect(kindOf({ k: "p", text: "a" })).toBe("p");
    expect(emptyBlock("bullet")).toEqual(bullets(""));
    expect(emptyBlock("number")).toEqual(numbers("decimal", 1, ""));
    expect(isEmptyBlock(bullets("", " "))).toBe(true);
    expect(isEmptyBlock(bullets("a"))).toBe(false);
  });

  it("number the items in the six styles, with letters that go on past z and roman numbers", () => {
    expect([1, 2, 10].map((n) => markerOf("decimal", n))).toEqual(["1.", "2.", "10."]);
    expect(markerOf("paren", 3)).toBe("3)");
    expect([1, 2, 26, 27, 28, 52, 53].map((n) => markerOf("lower", n))).toEqual(["a.", "b.", "z.", "aa.", "ab.", "az.", "ba."]);
    expect(markerOf("upper", 3)).toBe("C.");
    expect([1, 4, 9, 14, 40, 90, 1994].map((n) => markerOf("lroman", n))).toEqual(["i.", "iv.", "ix.", "xiv.", "xl.", "xc.", "mcmxciv."]);
    expect(markerOf("uroman", 12)).toBe("XII.");
    expect([markerOf("disc", 5), markerOf("circle", 5), markerOf("square", 5)]).toEqual(["•", "◦", "▪"]);
  });

  it("is made of what is typed in Viết tiếp when every line starts with a dash, a star or a bullet and a space, or with 1. or 1)", () => {
    expect(blockFromText("- một\n- hai")).toEqual(bullets("một", "hai"));
    expect(blockFromText("* một")).toEqual(bullets("một"));
    expect(blockFromText("• một\n•  hai")).toEqual(bullets("một", "hai"));
    expect(blockFromText("1. một\n2. hai")).toEqual(numbers("decimal", 1, "một", "hai"));
    expect(blockFromText("3) ba\n4) bốn")).toEqual(numbers("paren", 3, "ba", "bốn")); // goes on from the number it starts at
    expect(blockFromText("- một\nhai")).toEqual({ k: "p", text: "- một\nhai" }); // one line that is not a bullet and it is text
    expect(blockFromText("-một")).toEqual({ k: "p", text: "-một" }); // no space after the dash
    expect(blockFromText("1.5 điểm")).toEqual({ k: "p", text: "1.5 điểm" }); // a decimal number is not a list
    expect(blockFromText("- [ ] việc\n- [x] xong")).toEqual({ k: "check", items: [{ t: "việc", done: false }, { t: "xong", done: true }] }); // a checklist stays a checklist
  });

  it("come from a paragraph (an item for each line), and go back to the text", () => {
    expect(convertBlock({ k: "p", text: "một\nhai" }, "bullet")).toEqual(bullets("một", "hai"));
    expect(convertBlock({ k: "p", text: "một\nhai" }, "number")).toEqual(numbers("decimal", 1, "một", "hai"));
    expect(convertBlock(bullets("một", "hai"), "p")).toEqual({ k: "p", text: "một\nhai" });
    expect(convertBlock(numbers("decimal", 1, "một"), "code")).toEqual({ k: "code", text: "một" });
  });

  it("turn into a checklist and into each other with the items kept (a ticked item is not ticked in a list that has no boxes)", () => {
    const list: NoteBlock = { k: "check", items: [{ t: "a", done: true }, { t: "b", done: false }] };
    expect(convertBlock(list, "bullet")).toEqual(bullets("a", "b"));
    expect(convertBlock(list, "number")).toEqual(numbers("decimal", 1, "a", "b"));
    expect(convertBlock(bullets("a", "b"), "check")).toEqual({ k: "check", items: [{ t: "a", done: false }, { t: "b", done: false }] });
    expect(convertBlock(bullets("a", "b"), "number")).toEqual(numbers("decimal", 1, "a", "b"));
    expect(convertBlock(bullets("a"), "bullet")).toEqual(bullets("a")); // already one
  });

  it("change style from the gallery: a list keeps its items (and where it starts), anything else becomes one", () => {
    expect(withListStyle(numbers("decimal", 3, "a", "b"), "upper")).toEqual(numbers("upper", 3, "a", "b"));
    expect(withListStyle(numbers("decimal", 3, "a"), "square")).toEqual(listBlock(["a"], "square")); // a bullet has no start
    expect(withListStyle({ k: "p", text: "x\ny" }, "lroman")).toEqual(numbers("lroman", 1, "x", "y"));
    expect(withListStyle({ k: "check", items: [{ t: "z", done: true }] }, "circle")).toEqual(listBlock(["z"], "circle"));
  });

  it("the buttons of the toolbar: again takes a block back to a paragraph, the other list button changes the list", () => {
    expect(toggledKind(bullets("a"), "bullet")).toEqual({ k: "p", text: "a" });
    expect(toggledKind(listBlock(["a"], "square"), "bullet")).toEqual({ k: "p", text: "a" });
    expect(toggledKind(numbers("paren", 1, "a"), "number")).toEqual({ k: "p", text: "a" });
    expect(toggledKind(bullets("a"), "check")).toEqual({ k: "check", items: [{ t: "a", done: false }] });
    expect(toggledKind(bullets("a"), "number")).toEqual(numbers("decimal", 1, "a"));
    expect(toggledKind({ k: "check", items: [{ t: "a", done: false }] }, "bullet")).toEqual(bullets("a"));
    expect(toggledKind({ k: "check", items: [{ t: "a", done: false }] }, "check")).toEqual({ k: "p", text: "a" });
    expect(toggledKind({ k: "p", text: "a" }, "bullet")).toEqual(bullets("a"));
  });
});

describe("taking the mark off an item of a list", () => {
  const nums = (start: number, ...t: string[]): NoteBlock => listBlock(t, "decimal", start);

  it("makes the item a paragraph where it stands, keeping the items before as a list and the items after as a list that goes on from the next number (the item is not counted any more)", () => {
    const res = unmarkItem(nums(1, "a", "b", "c", "d"), 1)!;
    expect(res.blocks).toEqual([nums(1, "a"), { k: "p", text: "b" }, nums(2, "c", "d")]);
    expect(res.paragraph).toBe(1);
  });

  it("is only the paragraph when the item was the only one, and the list goes on from where it was when the item was the first", () => {
    expect(unmarkItem(nums(1, ""), 0)).toEqual({ blocks: [{ k: "p", text: "" }], paragraph: 0 });
    expect(unmarkItem(nums(1, "a", "b"), 0)).toEqual({ blocks: [{ k: "p", text: "a" }, nums(1, "b")], paragraph: 0 });
    expect(unmarkItem(nums(5, "a", "b", "c"), 2)).toEqual({ blocks: [nums(5, "a", "b"), { k: "p", text: "c" }], paragraph: 1 });
  });

  it("keeps the style, and a list with bullets has no numbers to go on from", () => {
    const res = unmarkItem(listBlock(["a", "b", "c"], "square"), 1)!;
    expect(res.blocks).toEqual([listBlock(["a"], "square"), { k: "p", text: "b" }, listBlock(["c"], "square")]);
    expect(unmarkItem(listBlock(["a", "b", "c"], "upper", 3), 1)!.blocks[2]).toEqual(listBlock(["c"], "upper", 4));
  });

  it("does not apply to a checklist, to anything else, or to an item that is not there", () => {
    expect(unmarkItem({ k: "check", items: [{ t: "a", done: false }] }, 0)).toBeNull();
    expect(unmarkItem({ k: "p", text: "a" }, 0)).toBeNull();
    expect(unmarkItem(nums(1, "a"), 3)).toBeNull();
  });
});
