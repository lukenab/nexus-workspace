import { describe, expect, it } from "vitest";
import { blockFromText, emptyBlock, insertBlock, isEmptyBlock, moveBlock, removeBlock, replaceBlock } from "@/lib/note-blocks";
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
  it("replace, remove, insert and move return new lists and leave the old one alone", () => {
    const list = [p("a"), p("b"), p("c")];
    expect(replaceBlock(list, 1, p("B")).map((b) => (b as { text: string }).text)).toEqual(["a", "B", "c"]);
    expect(removeBlock(list, 0).length).toBe(2);
    expect(insertBlock(list, 1, p("x")).map((b) => (b as { text: string }).text)).toEqual(["a", "x", "b", "c"]);
    expect(moveBlock(list, 0, 1).map((b) => (b as { text: string }).text)).toEqual(["b", "a", "c"]);
    expect(moveBlock(list, 2, -1).map((b) => (b as { text: string }).text)).toEqual(["a", "c", "b"]);
    expect(moveBlock(list, 0, -1)).toBe(list);
    expect(moveBlock(list, 2, 1)).toBe(list);
    expect(list.length).toBe(3);
  });
});
