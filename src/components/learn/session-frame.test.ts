import { describe, expect, it, vi } from "vitest";
import { ignoreRepeat } from "@/components/learn/session-frame";
import { QUIZ_COPY } from "@/config/learn";

const key = (k: string, repeat: boolean) => ({ key: k, repeat, preventDefault: vi.fn() });

describe("a key held down in a round of study", () => {
  it("is ignored from the second press on for the keys that move or go on, and Enter is kept from pressing the focused button again", () => {
    for (const k of ["ArrowRight", "ArrowLeft", "Enter"]) {
      const e = key(k, true);
      expect(ignoreRepeat(e)).toBe(true);
      expect(e.preventDefault).toHaveBeenCalledTimes(1);
    }
  });
  it("lets the first press through, and keys that do not move", () => {
    for (const e of [key("ArrowRight", false), key("Enter", false), key("1", true), key(" ", true)]) {
      expect(ignoreRepeat(e)).toBe(false);
      expect(e.preventDefault).not.toHaveBeenCalled();
    }
  });
});

describe("the line of keys under a question", () => {
  it("says what the keys do on a question not answered, on one answered, and on the last", () => {
    expect(QUIZ_COPY.keys({ answered: false, last: false, options: 4, first: true })).toBe("1–4 chọn đáp án · → bỏ qua câu này");
    expect(QUIZ_COPY.keys({ answered: false, last: false, options: 12, first: false })).toBe("1–9 chọn đáp án · → bỏ qua câu này · ← câu trước");
    expect(QUIZ_COPY.keys({ answered: true, last: false, options: 4, first: false })).toBe("Enter hoặc → sang câu tiếp · ← câu trước");
    expect(QUIZ_COPY.keys({ answered: true, last: true, options: 4, first: true })).toBe("Enter hoặc → xem kết quả");
  });
});
