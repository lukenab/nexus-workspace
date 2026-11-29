import { describe, expect, it } from "vitest";
import { fillGrid, parseTableText } from "@/lib/table-text";
import { TABLE_CELL_MAX, TABLE_COLS_MAX, TABLE_ROWS_MAX } from "@/lib/note-blocks";

describe("the cells of a text", () => {
  it("tells the columns apart by Tab, as a spreadsheet copies them", () => {
    const t = parseTableText("English\tTiếng Việt\tGhi chú\nScope\tPhạm vi\tLàm gì, không làm gì");
    expect(t?.separator).toBe("tab");
    expect(t?.rows).toEqual([["English", "Tiếng Việt", "Ghi chú"], ["Scope", "Phạm vi", "Làm gì, không làm gì"]]);
  });
  it("prefers Tab over the commas that are in the text", () => {
    expect(parseTableText("a, b\tc\nd\te")?.rows).toEqual([["a, b", "c"], ["d", "e"]]);
  });
  it("knows a Markdown table and leaves out its ruler", () => {
    const t = parseTableText("| Tên | Điểm |\n| --- | :---: |\n| An | 9 |");
    expect(t?.separator).toBe("pipe");
    expect(t?.rows).toEqual([["Tên", "Điểm"], ["An", "9"]]);
  });
  it("splits on two or more spaces, a semicolon or a comma when there is no Tab", () => {
    expect(parseTableText("Scope   Phạm vi\nBudget   Ngân sách")?.rows).toEqual([["Scope", "Phạm vi"], ["Budget", "Ngân sách"]]);
    expect(parseTableText("a;b\nc;d")?.separator).toBe("semicolon");
    expect(parseTableText("a,b,c\nd,e,f")?.rows).toEqual([["a", "b", "c"], ["d", "e", "f"]]);
  });
  it("does not take a single space for a separator", () => {
    expect(parseTableText("Project charter\nBudget cap")?.rows).toEqual([["Project charter"], ["Budget cap"]]);
  });
  it("makes the rows as wide as the widest and skips empty lines", () => {
    expect(parseTableText("a\tb\tc\n\n   \nd\te")?.rows).toEqual([["a", "b", "c"], ["d", "e", ""]]);
  });
  it("is nothing for one line with no separator, or for no text", () => {
    expect(parseTableText("một dòng thôi")).toBeNull();
    expect(parseTableText("  \n ")).toBeNull();
  });
  it("one line with a separator is a row", () => {
    expect(parseTableText("a\tb")?.rows).toEqual([["a", "b"]]);
  });
  it("keeps within the limits of a table", () => {
    const wide = parseTableText(Array.from({ length: TABLE_COLS_MAX + 3 }, (_, i) => `c${i}`).join("\t"))!;
    expect(wide.rows[0]).toHaveLength(TABLE_COLS_MAX);
    expect(wide.rows[0][TABLE_COLS_MAX - 1]).toBe(`c${TABLE_COLS_MAX - 1} c${TABLE_COLS_MAX} c${TABLE_COLS_MAX + 1} c${TABLE_COLS_MAX + 2}`);
    expect(parseTableText(Array.from({ length: TABLE_ROWS_MAX + 5 }, (_, i) => `a${i}\tb`).join("\n"))!.rows).toHaveLength(TABLE_ROWS_MAX);
    expect(parseTableText(`${"x".repeat(TABLE_CELL_MAX + 50)}\tb`)!.rows[0][0]).toHaveLength(TABLE_CELL_MAX);
  });
});

describe("writing cells into a table", () => {
  const rows = [["a", "b"], ["c", "d"]];
  it("fills from the cell and leaves the rest", () => {
    expect(fillGrid(rows, 1, 0, [["x"], ["y"]])).toEqual([["a", "b"], ["x", "d"], ["y", ""]]);
  });
  it("adds rows and columns where the data runs past the end", () => {
    expect(fillGrid(rows, 0, 1, [["1", "2", "3"]])).toEqual([["a", "1", "2", "3"], ["c", "d", "", ""]]);
  });
  it("leaves out what does not fit in the limits", () => {
    const big = fillGrid(rows, TABLE_ROWS_MAX - 1, TABLE_COLS_MAX - 1, [["p", "q"], ["r", "s"]]);
    expect(big).toHaveLength(TABLE_ROWS_MAX);
    expect(big[0]).toHaveLength(TABLE_COLS_MAX);
    expect(big[TABLE_ROWS_MAX - 1][TABLE_COLS_MAX - 1]).toBe("p");
  });
});
