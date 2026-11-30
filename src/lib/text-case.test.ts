import { describe, expect, it } from "vitest";
import { convertCase, convertCaseRange } from "@/lib/text-case";

describe("changing the case of text", () => {
  it("all capitals and all small letters, with Vietnamese letters", () => {
    expect(convertCase("Điều lệ dự án", "upper")).toBe("ĐIỀU LỆ DỰ ÁN");
    expect(convertCase("ĐIỀU LỆ Dự Án", "lower")).toBe("điều lệ dự án");
  });
  it("a capital at the start of every word and small letters after it", () => {
    expect(convertCase("project charter (điều lệ dự án)", "title")).toBe("Project Charter (Điều Lệ Dự Án)");
    expect(convertCase("PROJECT cHARTER", "title")).toBe("Project Charter");
  });
  it("keeps the apostrophe inside a word, digits and punctuation", () => {
    expect(convertCase("don't stop 2nd-try", "title")).toBe("Don't Stop 2nd-Try");
  });
  it("keeps the length, so marks stay where they are", () => {
    expect(convertCase("straße", "upper")).toHaveLength("straße".length); // ß has no one-letter capital: left as it is
    expect(convertCase("straße", "upper")).toBe("STRAßE");
  });
  it("changes only the selected part, or everything when nothing is selected", () => {
    expect(convertCaseRange("abc def ghi", 4, 7, "upper")).toBe("abc DEF ghi");
    expect(convertCaseRange("abc def", 2, 2, "upper")).toBe("ABC DEF");
    expect(convertCaseRange("abc def ghi", 7, 4, "upper")).toBe("abc DEF ghi");
  });
});
